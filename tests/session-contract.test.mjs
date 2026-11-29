import test from 'node:test';
import assert from 'node:assert/strict';
import { createSessionContract } from '../server/session-contract.mjs';

// Synthetic values only. No real accounts, emails or credentials.
const email='usuario@example.test';
const password='Contraseña-Segura-Ejemplo-2026!';
const HANDLE='synthetic-session-handle-0123456789abcdef';
const TOKEN='synthetic-recovery-token-0123456789abcdef';
const SRC='verified-ingress';

function fixture(overrides={}){
  const calls={authenticate:[],resolve:[],revoke:[],recovery:[],confirm:[],guard:[]};
  const identityGateway={
    async authenticate(r){calls.authenticate.push(r);return {outcome:'authenticated',sessionHandle:HANDLE};},
    async resolveSession(r){calls.resolve.push(r);return {active:true,emailVerified:true};},
    async revokeSession(r){calls.revoke.push(r);return true;},
    async requestRecovery(r){calls.recovery.push(r);return true;},
    async confirmRecovery(r){calls.confirm.push(r);return true;},
    ...overrides.gateway
  };
  const abuseGuard=async v=>{calls.guard.push(v);return true;};
  const handle=createSessionContract({identityGateway,abuseGuard:overrides.guard??abuseGuard});
  const call=(method,path,extra={})=>handle({method,path,trustedSource:SRC,...extra});
  return {
    calls,handle,
    login:(body={email,password},o={})=>call('POST','/api/v1/auth/login',{body,...o}),
    session:(o={sessionHandle:HANDLE})=>call('GET','/api/v1/auth/session',o),
    logout:(o={sessionHandle:HANDLE})=>call('POST','/api/v1/auth/logout',o),
    recover:(body={email},o={})=>call('POST','/api/v1/auth/recovery',{body,...o}),
    confirm:(body={token:TOKEN,newPassword:password},o={})=>call('POST','/api/v1/auth/recovery/confirm',{body,...o})
  };
}

test('fail-closed: every gateway method and the antiabuse guard are mandatory',()=>{
  const full={authenticate(){},resolveSession(){},revokeSession(){},requestRecovery(){},confirmRecovery(){}};
  assert.throws(()=>createSessionContract(),/obligatorias/);
  assert.throws(()=>createSessionContract({identityGateway:full}),/obligatorias/);
  for(const missing of Object.keys(full)){
    const partial={...full};delete partial[missing];
    assert.throws(()=>createSessionContract({identityGateway:partial,abuseGuard:()=>true}),/obligatorias/,missing);
  }
  assert.doesNotThrow(()=>createSessionContract({identityGateway:full,abuseGuard:()=>true}));
});

test('unknown routes and methods are 404; no route accepts the wrong verb',async()=>{
  const f=fixture();
  assert.equal((await f.handle({method:'GET',path:'/api/v1/auth/login',trustedSource:SRC})).status,404);
  assert.equal((await f.handle({method:'POST',path:'/api/v1/auth/session',trustedSource:SRC})).status,404);
  assert.equal((await f.handle({method:'POST',path:'/api/v1/auth/unknown',trustedSource:SRC})).status,404);
  assert.equal((await f.handle()).status,404);
});

test('missing trusted source fails closed on every route before anything is touched',async()=>{
  for(const trustedSource of [undefined,null,'',42,{},['x']]){
    const f=fixture();
    const results=[
      await f.login(undefined,{trustedSource}),
      await f.session({sessionHandle:HANDLE,trustedSource}),
      await f.logout({sessionHandle:HANDLE,trustedSource}),
      await f.recover(undefined,{trustedSource}),
      await f.confirm(undefined,{trustedSource})
    ];
    for(const r of results){
      assert.equal(r.status,503);
      assert.deepEqual(r.body,{code:'IDENTITY_UNAVAILABLE'});
    }
    assert.equal(f.calls.guard.length,0);
    for(const key of ['authenticate','resolve','revoke','recovery','confirm'])assert.equal(f.calls[key].length,0,key);
  }
});

test('login: exact body, normalized email, session handle only out of band',async()=>{
  const f=fixture();
  const res=await f.login({email:'  USUARIO@EXAMPLE.TEST ',password});
  assert.equal(res.status,200);
  assert.deepEqual(res.body,{code:'AUTHENTICATED'});
  assert.equal(res.headers['cache-control'],'no-store');
  assert.equal(res.headers['set-cookie'],undefined);
  // The trusted adapter reads the handle; accidental serialization never leaks it.
  assert.equal(res.sessionHandle,HANDLE);
  assert.doesNotMatch(JSON.stringify(res),/synthetic-session|sessionHandle|token|password|usuario@/i);
  assert.deepEqual(f.calls.authenticate,[{email,password}]);
  assert.deepEqual(f.calls.guard,[{action:'login',trustedSource:SRC}]);
});

test('login: invalid shapes and client-supplied identity never reach antiabuse or provider',async()=>{
  const f=fixture();
  const invalid=[
    null,[],'x',{},
    {email,password,role:'admin'},{email,password,tenantId:'other'},{email,password,userId:'u1'},
    {email},{password},
    {email:'not-email',password},{email:'a@bad..test',password},{email:'\u0000x@example.test',password},
    {email,password:''},{email,password:'a'.repeat(1025)},{email,password:'con\ncontrol'},{email,password:12345678901234}
  ];
  for(const body of invalid){
    const r=await f.login(body);
    assert.equal(r.status,422,JSON.stringify(body)?.replace(password,'[SECRET]'));
    assert.deepEqual(r.body,{code:'INVALID_LOGIN'});
    assert.equal(r.sessionHandle,undefined);
  }
  assert.equal(f.calls.guard.length,0);
  assert.equal(f.calls.authenticate.length,0);
});

test('requests without any body are rejected, not defaulted',async()=>{
  const f=fixture();
  for(const [path,code] of [['/api/v1/auth/login','INVALID_LOGIN'],['/api/v1/auth/recovery','INVALID_RECOVERY'],['/api/v1/auth/recovery/confirm','INVALID_RECOVERY']]){
    const r=await f.handle({method:'POST',path,trustedSource:SRC});
    assert.equal(r.status,422);
    assert.deepEqual(r.body,{code});
  }
  assert.equal(f.calls.guard.length,0);
});

test('login: sign-in accepts any stored password length (policy minimum applies at sign-up only)',async()=>{
  const f=fixture();
  assert.equal((await f.login({email,password:'corta'})).status,200);
});

test('login: wrong credentials, unknown account and MFA are indistinguishable; no session is created',async()=>{
  const responses=[];
  for(const outcome of ['denied','mfa_required']){
    const f=fixture({gateway:{authenticate:async()=>({outcome})}});
    const r=await f.login();
    assert.equal(r.status,401);
    assert.equal(r.sessionHandle,undefined);
    responses.push(JSON.stringify(r));
  }
  assert.equal(new Set(responses).size,1);
  assert.deepEqual(JSON.parse(responses[0]).body,{code:'INVALID_CREDENTIALS'});
});

test('login: a verified-credentials account without verified email is told so, without a session',async()=>{
  const f=fixture({gateway:{authenticate:async()=>({outcome:'unverified_email',sessionHandle:HANDLE})}});
  const r=await f.login();
  assert.equal(r.status,403);
  assert.deepEqual(r.body,{code:'EMAIL_NOT_VERIFIED'});
  assert.equal(r.sessionHandle,undefined);
});

test('login: only an exact "authenticated" outcome with a well-formed handle creates a session',async()=>{
  const bad=[
    undefined,null,true,'authenticated',{},{outcome:'AUTHENTICATED',sessionHandle:HANDLE},
    {outcome:'authenticated'},{outcome:'authenticated',sessionHandle:''},
    {outcome:'authenticated',sessionHandle:'short'},{outcome:'authenticated',sessionHandle:'has space and !!! chars 0123456789'},
    {outcome:'authenticated',sessionHandle:12345},{outcome:'something-new'}
  ];
  for(const value of bad){
    const f=fixture({gateway:{authenticate:async()=>value}});
    const r=await f.login();
    assert.equal(r.status,503,JSON.stringify(value));
    assert.deepEqual(r.body,{code:'IDENTITY_UNAVAILABLE'});
    assert.equal(r.sessionHandle,undefined);
  }
});

test('login: rate limit and provider failure fail closed without leaking details',async()=>{
  const limited=fixture({guard:async()=>false});
  const r1=await limited.login();
  assert.equal(r1.status,429);
  assert.deepEqual(r1.body,{code:'RATE_LIMITED'});
  assert.equal(limited.calls.authenticate.length,0);
  const notStrictTrue=fixture({guard:async()=>'yes'});
  assert.equal((await notStrictTrue.login()).status,429);
  const broken=fixture({gateway:{authenticate:async()=>{throw new Error('SQL DETAIL: private@example.test '+password);}}});
  const r2=await broken.login();
  assert.equal(r2.status,503);
  assert.doesNotMatch(JSON.stringify(r2),/SQL|example\.test|Contraseña/);
});

test('session: only an active, email-verified session is reported; nothing else is exposed',async()=>{
  const f=fixture();
  const ok=await f.session();
  assert.equal(ok.status,200);
  assert.deepEqual(ok.body,{code:'SESSION_ACTIVE'});
  assert.deepEqual(f.calls.resolve,[{sessionHandle:HANDLE}]);
  assert.doesNotMatch(JSON.stringify(ok),/userId|tenant|role|email|synthetic-session/i);

  for(const value of [null,undefined,false,{active:false},{active:true},{active:'true',emailVerified:true},{active:true,emailVerified:'yes'}]){
    const g=fixture({gateway:{resolveSession:async()=>value}});
    const r=await g.session();
    // Missing/ambiguous provider answers must never grant an active session.
    assert.notEqual(r.status,200,JSON.stringify(value));
  }
  const inactive=await fixture({gateway:{resolveSession:async()=>({active:false})}}).session();
  assert.equal(inactive.status,401);
  assert.deepEqual(inactive.body,{code:'NO_SESSION'});
  const unverified=await fixture({gateway:{resolveSession:async()=>({active:true,emailVerified:false})}}).session();
  assert.equal(unverified.status,403);
  assert.deepEqual(unverified.body,{code:'EMAIL_NOT_VERIFIED'});
});

test('session: absent or malformed handles are 401 without touching provider or guard',async()=>{
  const f=fixture();
  for(const sessionHandle of [undefined,null,'',42,'short','has space and !!! chars 0123456789','x'.repeat(2049)]){
    const r=await f.session({sessionHandle});
    assert.equal(r.status,401);
    assert.deepEqual(r.body,{code:'NO_SESSION'});
  }
  assert.equal(f.calls.resolve.length,0);
  assert.equal(f.calls.guard.length,0);
});

test('session: provider failure and rate limit fail closed',async()=>{
  const broken=fixture({gateway:{resolveSession:async()=>{throw new Error('boom');}}});
  assert.equal((await broken.session()).status,503);
  const limited=fixture({guard:async()=>false});
  assert.equal((await limited.session()).status,429);
  assert.equal(limited.calls.resolve.length,0);
});

test('logout: revokes the presented handle and is idempotent without one',async()=>{
  const f=fixture();
  const r=await f.logout();
  assert.equal(r.status,200);
  assert.deepEqual(r.body,{code:'LOGGED_OUT'});
  assert.deepEqual(f.calls.revoke,[{sessionHandle:HANDLE}]);
  const none=await fixture().logout({sessionHandle:undefined});
  assert.equal(none.status,200);
  assert.deepEqual(none.body,{code:'LOGGED_OUT'});
});

test('logout: a failed revocation is never reported as success',async()=>{
  const f=fixture({gateway:{revokeSession:async()=>{throw new Error('store down');}}});
  const r=await f.logout();
  assert.equal(r.status,503);
  assert.deepEqual(r.body,{code:'IDENTITY_UNAVAILABLE'});
  const notRevoked=fixture({gateway:{revokeSession:async()=>false}});
  assert.equal((await notRevoked.logout()).status,503);
});

test('recovery: identical answer whether or not the account exists; only the provider is told',async()=>{
  const existing=fixture(),unknown=fixture({gateway:{requestRecovery:async()=>false}});
  const a=await existing.recover({email:' USUARIO@EXAMPLE.TEST '}),b=await unknown.recover();
  assert.equal(a.status,202);
  assert.deepEqual(a,b);
  assert.deepEqual(a.body,{code:'CHECK_EMAIL'});
  assert.deepEqual(existing.calls.recovery,[{email}]);
  assert.doesNotMatch(JSON.stringify(a),/usuario@|token/i);
});

test('recovery: invalid input never reaches antiabuse or provider; failures are generic',async()=>{
  const f=fixture();
  for(const body of [null,[],{},{email:'nope'},{email,role:'admin'},{email,extra:1},{email:42}]){
    const r=await f.recover(body);
    assert.equal(r.status,422);
    assert.deepEqual(r.body,{code:'INVALID_RECOVERY'});
  }
  assert.equal(f.calls.guard.length,0);
  assert.equal(f.calls.recovery.length,0);
  assert.equal((await fixture({guard:async()=>false}).recover()).status,429);
  const broken=fixture({gateway:{requestRecovery:async()=>{throw new Error('SQL '+email);}}});
  const r=await broken.recover();
  assert.equal(r.status,503);
  assert.doesNotMatch(JSON.stringify(r),/SQL|example\.test/);
});

test('recovery confirmation: strong password and well-formed one-use token required',async()=>{
  const f=fixture();
  const ok=await f.confirm();
  assert.equal(ok.status,200);
  assert.deepEqual(ok.body,{code:'PASSWORD_RESET'});
  assert.deepEqual(f.calls.confirm,[{token:TOKEN,newPassword:password}]);
  assert.doesNotMatch(JSON.stringify(ok),/Contraseña|synthetic-recovery/);

  const g=fixture();
  for(const body of [
    null,{},{token:TOKEN},{newPassword:password},
    {token:'short',newPassword:password},{token:'bad token with spaces 0123456789',newPassword:password},
    {token:TOKEN,newPassword:'corta'},{token:TOKEN,newPassword:'a'.repeat(1025)},{token:TOKEN,newPassword:'con\ncontrol-0123456789'},
    {token:TOKEN,newPassword:password,role:'admin'},{token:TOKEN,newPassword:password,email}
  ]){
    const r=await g.confirm(body);
    assert.equal(r.status,422,JSON.stringify(body)?.replace(password,'[SECRET]'));
    assert.deepEqual(r.body,{code:'INVALID_RECOVERY'});
  }
  assert.equal(g.calls.guard.length,0);
  assert.equal(g.calls.confirm.length,0);
});

test('recovery confirmation: expired/used tokens, rate limit and provider failure fail closed',async()=>{
  const expired=fixture({gateway:{confirmRecovery:async()=>false}});
  const r=await expired.confirm();
  assert.equal(r.status,400);
  assert.deepEqual(r.body,{code:'RECOVERY_FAILED'});
  const notStrict=fixture({gateway:{confirmRecovery:async()=>'ok'}});
  assert.equal((await notStrict.confirm()).status,400);
  assert.equal((await fixture({guard:async()=>false}).confirm()).status,429);
  const broken=fixture({gateway:{confirmRecovery:async()=>{throw new Error('SQL '+password);}}});
  const b=await broken.confirm();
  assert.equal(b.status,503);
  assert.doesNotMatch(JSON.stringify(b),/SQL|Contraseña/);
});

test('antiabuse receives the action name for every credential-bearing route',async()=>{
  const f=fixture();
  await f.login();await f.session();await f.logout();await f.recover();await f.confirm();
  assert.deepEqual(f.calls.guard.map(g=>g.action),['login','session','logout','recovery','recovery-confirm']);
  assert.ok(f.calls.guard.every(g=>g.trustedSource===SRC));
});

test('every reply is frozen, uncacheable and carries no set-cookie',async()=>{
  const f=fixture();
  for(const r of [await f.login(),await f.session(),await f.logout(),await f.recover(),await f.confirm()]){
    assert.ok(Object.isFrozen(r)&&Object.isFrozen(r.body)&&Object.isFrozen(r.headers));
    assert.equal(r.headers['cache-control'],'no-store');
    assert.equal(r.headers['set-cookie'],undefined);
  }
});
