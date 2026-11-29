import test from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { createRegistrationContract } from '../server/registration-contract.mjs';
import { createSessionContract } from '../server/session-contract.mjs';
import { createApiContract } from '../server/api-contract.mjs';

// Integration of the three backend contracts over ONE in-memory identity
// provider double. The double exists only in this test: it stores plaintext
// passwords and has no hashing, persistence or real email. A production
// provider must be a reviewed service. All identities are synthetic.
const SRC='verified-ingress';
const TTL=15*60*1000;
const ORG_A='10000000-0000-4000-8000-000000000001';
const ORG_B='10000000-0000-4000-8000-000000000002';
const DOC_A1='30000000-0000-4000-8000-0000000000a1';
const DOC_A2='30000000-0000-4000-8000-0000000000a2';
const DOC_B1='30000000-0000-4000-8000-0000000000b1';
const PW_ALICE='Alicia-Ejemplo-2026-Uno!';
const PW_BOB='Roberto-Ejemplo-2026-Dos!';

function world(){
  let now=1_000_000;
  const accounts=new Map(),memberships=new Map(),sessions=new Map();
  const verifyTokens=new Map(),recoveryTokens=new Map(),outbox=[];
  let nextId=1;
  const opaque=()=>randomBytes(24).toString('base64url');
  const live=handle=>{
    const s=sessions.get(handle);
    if(!s)return null;
    if(now>=s.expires){sessions.delete(handle);return null;}
    return s;
  };
  const identityGateway={
    // --- registration boundary
    async registerPending({email,password}){
      if(accounts.has(email))return;            // never alters or reveals an existing account
      accounts.set(email,{id:'user_'+nextId++,password,verified:false});
      const token=opaque();verifyTokens.set(token,email);outbox.push({kind:'verify',to:email,token});
    },
    async verifyEmail({token}){
      const email=verifyTokens.get(token);
      if(!email)return false;
      verifyTokens.delete(token);                // one use
      accounts.get(email).verified=true;
      return true;
    },
    // --- session boundary
    async authenticate({email,password}){
      const acct=accounts.get(email);
      if(!acct||acct.password!==password)return {outcome:'denied'};
      if(!acct.verified)return {outcome:'unverified_email'};
      const sessionHandle=opaque();
      sessions.set(sessionHandle,{email,expires:now+TTL});
      return {outcome:'authenticated',sessionHandle};
    },
    async resolveSession({sessionHandle}){
      const s=live(sessionHandle);
      return s?{active:true,emailVerified:accounts.get(s.email).verified}:{active:false};
    },
    async revokeSession({sessionHandle}){sessions.delete(sessionHandle);return true;},
    async requestRecovery({email}){
      const acct=accounts.get(email);
      if(acct?.verified){const token=opaque();recoveryTokens.set(token,email);outbox.push({kind:'recovery',to:email,token});}
      return true;
    },
    async confirmRecovery({token,newPassword}){
      const email=recoveryTokens.get(token);
      if(!email)return false;
      recoveryTokens.delete(token);              // one use
      accounts.get(email).password=newPassword;
      for(const [handle,s] of sessions)if(s.email===email)sessions.delete(handle); // revoke prior sessions
      return true;
    }
  };
  const abuseGuard=async()=>true;
  const registration=createRegistrationContract({identityGateway,abuseGuard,termsVersion:'v1'});
  const session=createSessionContract({identityGateway,abuseGuard});

  const docs=[
    {id:DOC_A1,tenantId:ORG_A,createdBy:'user_1',status:'draft',countryCode:'VE',legalJurisdiction:'VE'},
    {id:DOC_A2,tenantId:ORG_A,createdBy:'someone_else',status:'draft',countryCode:'VE',legalJurisdiction:'VE'},
    {id:DOC_B1,tenantId:ORG_B,createdBy:'user_2',status:'draft',countryCode:'VE',legalJurisdiction:'VE'}
  ];
  const saved=[];
  const api=createApiContract({
    // The adapter would map a cookie to this bearer; the actor is derived
    // ONLY from the provider's live session, never from request fields.
    verifyBearer:async handle=>{
      const s=live(handle);
      if(!s)throw new Error('no session');
      const acct=accounts.get(s.email),m=memberships.get(s.email);
      if(!m)throw new Error('no membership');
      return {id:acct.id,tenantId:m.orgId,role:m.role,sessionVerified:acct.verified===true};
    },
    repository:{
      listDocuments:async org=>docs.filter(d=>d.tenantId===org),
      getDocument:async({organizationId,documentId})=>docs.find(d=>d.tenantId===organizationId&&d.id===documentId),
      savePreparedRequest:async d=>{saved.push(d);}
    }
  });

  const w={
    registration,session,rawApi:api,
    advance:ms=>{now+=ms;},
    grant:(email,orgId,role)=>memberships.set(email,{orgId,role}),
    sessionCount:()=>sessions.size,
    saved,
    tokenFor:(kind,to)=>outbox.filter(m=>m.kind===kind&&m.to===to).at(-1)?.token,
    register:(email,password)=>registration({method:'POST',path:'/api/v1/auth/register',trustedSource:SRC,
      body:{email,password,termsAccepted:true,termsVersion:'v1',countryCode:'VE'}}),
    verify:token=>registration({method:'POST',path:'/api/v1/auth/verify-email',trustedSource:SRC,body:{token}}),
    login:(email,password)=>session({method:'POST',path:'/api/v1/auth/login',trustedSource:SRC,body:{email,password}}),
    whoami:sessionHandle=>session({method:'GET',path:'/api/v1/auth/session',trustedSource:SRC,sessionHandle}),
    logout:sessionHandle=>session({method:'POST',path:'/api/v1/auth/logout',trustedSource:SRC,sessionHandle}),
    recover:email=>session({method:'POST',path:'/api/v1/auth/recovery',trustedSource:SRC,body:{email}}),
    confirm:(token,newPassword)=>session({method:'POST',path:'/api/v1/auth/recovery/confirm',trustedSource:SRC,body:{token,newPassword}}),
    listDocs:(handle,org)=>api({method:'GET',path:`/api/v1/organizations/${org}/documents`,authorization:handle===undefined?undefined:'Bearer '+handle}),
    prepare:(handle,org,documentId)=>api({method:'POST',path:`/api/v1/organizations/${org}/prepared-requests`,
      authorization:'Bearer '+handle,body:{countryCode:'VE',documentId}}),
    // Full onboarding through the public contracts only.
    async onboard(email,password,orgId,role){
      assert.equal((await w.register(email,password)).status,202);
      assert.equal((await w.verify(w.tokenFor('verify',email))).status,200);
      w.grant(email,orgId,role);
      const r=await w.login(email,password);
      assert.equal(r.status,200);
      return r.sessionHandle;
    }
  };
  return w;
}

test('two people in two organizations: each reaches only their own tenant, never the other',async()=>{
  const w=world();
  const alice=await w.onboard('alicia@example.test',PW_ALICE,ORG_A,'member');   // user_1
  const bob=await w.onboard('roberto@example.test',PW_BOB,ORG_B,'member');      // user_2

  const own=await w.listDocs(alice,ORG_A);
  assert.equal(own.status,200);
  // A member only sees documents they authored, even inside their own org.
  assert.deepEqual(own.body.documents.map(d=>d.id),[DOC_A1]);
  assert.deepEqual((await w.listDocs(bob,ORG_B)).body.documents.map(d=>d.id),[DOC_B1]);

  // Cross-tenant: indistinguishable from "does not exist", in both directions.
  const aliceIntoB=await w.listDocs(alice,ORG_B),bobIntoA=await w.listDocs(bob,ORG_A);
  assert.equal(aliceIntoB.status,404);
  assert.equal(bobIntoA.status,404);
  assert.deepEqual(aliceIntoB.body,{code:'NOT_FOUND'});
  assert.doesNotMatch(JSON.stringify([aliceIntoB,bobIntoA]),new RegExp(`${DOC_A1}|${DOC_B1}`));

  // Cannot prepare a request against the other organization's document by any path.
  assert.equal((await w.prepare(alice,ORG_B,DOC_B1)).status,404);
  assert.equal((await w.prepare(alice,ORG_A,DOC_B1)).status,404);
  assert.equal((await w.prepare(bob,ORG_A,DOC_A1)).status,404);
  assert.equal(w.saved.length,0);

  // Own tenant works end to end, and stays synthetic.
  const ok=await w.prepare(alice,ORG_A,DOC_A1);
  assert.equal(ok.status,201);
  assert.equal(ok.body.demoOnly,true);
  assert.equal(w.saved.length,1);
});

test('no session, a forged handle or a handle from login-less users cannot operate',async()=>{
  const w=world();
  await w.onboard('alicia@example.test',PW_ALICE,ORG_A,'member');
  for(const handle of [undefined,'','short','forged-handle-0123456789abcdef-xyz']){
    const r=await w.listDocs(handle,ORG_A);
    assert.equal(r.status,401);
    assert.deepEqual(r.body,{code:'UNAUTHORIZED'});
  }
});

test('an account without verified email never obtains a session and cannot operate',async()=>{
  const w=world();
  assert.equal((await w.register('dario@example.test',PW_BOB)).status,202);
  w.grant('dario@example.test',ORG_A,'admin');   // even with membership and privileged role

  const denied=await w.login('dario@example.test',PW_BOB);
  assert.equal(denied.status,403);
  assert.deepEqual(denied.body,{code:'EMAIL_NOT_VERIFIED'});
  assert.equal(denied.sessionHandle,undefined);
  assert.equal(w.sessionCount(),0);
  assert.equal((await w.listDocs(undefined,ORG_A)).status,401);

  // Wrong password for the same unverified account looks like any other wrong password.
  const wrong=await w.login('dario@example.test','Otra-Clave-Ejemplo-2026!');
  assert.equal(wrong.status,401);
  assert.deepEqual(wrong.body,{code:'INVALID_CREDENTIALS'});

  // A verification token cannot be replayed.
  const token=w.tokenFor('verify','dario@example.test');
  assert.equal((await w.verify(token)).status,200);
  assert.equal((await w.verify(token)).status,400);
});

test('sign-out revokes the session everywhere it is honored',async()=>{
  const w=world();
  const alice=await w.onboard('alicia@example.test',PW_ALICE,ORG_A,'member');
  assert.equal((await w.whoami(alice)).status,200);
  assert.equal((await w.listDocs(alice,ORG_A)).status,200);

  assert.equal((await w.logout(alice)).status,200);
  const after=await w.whoami(alice);
  assert.equal(after.status,401);
  assert.deepEqual(after.body,{code:'NO_SESSION'});
  assert.equal((await w.listDocs(alice,ORG_A)).status,401);
  assert.equal((await w.logout(alice)).status,200);   // idempotent
});

test('an expired session stops working in both the session endpoint and the API',async()=>{
  const w=world();
  const alice=await w.onboard('alicia@example.test',PW_ALICE,ORG_A,'member');
  w.advance(TTL-1);
  assert.equal((await w.whoami(alice)).status,200);
  w.advance(1);
  assert.equal((await w.whoami(alice)).status,401);
  assert.equal((await w.listDocs(alice,ORG_A)).status,401);
});

test('account recovery sets a new password, revokes every prior session and tokens are one-use',async()=>{
  const w=world();
  const first=await w.onboard('alicia@example.test',PW_ALICE,ORG_A,'member');
  const second=(await w.login('alicia@example.test',PW_ALICE)).sessionHandle;
  assert.notEqual(first,second);

  // Same public answer for a real and an unknown account; only the real one gets mail.
  const real=await w.recover('alicia@example.test'),ghost=await w.recover('nadie@example.test');
  assert.deepEqual(real,ghost);
  assert.equal(w.tokenFor('recovery','nadie@example.test'),undefined);

  const token=w.tokenFor('recovery','alicia@example.test');
  const newPassword='Nueva-Clave-Ejemplo-2026!';
  assert.equal((await w.confirm(token,newPassword)).status,200);
  assert.equal((await w.confirm(token,'Otra-Nueva-Clave-2026!!')).status,400);   // replay

  for(const handle of [first,second]){
    assert.equal((await w.whoami(handle)).status,401);
    assert.equal((await w.listDocs(handle,ORG_A)).status,401);
  }
  assert.equal((await w.login('alicia@example.test',PW_ALICE)).status,401);       // old password dead
  const fresh=await w.login('alicia@example.test',newPassword);
  assert.equal(fresh.status,200);
  assert.equal((await w.listDocs(fresh.sessionHandle,ORG_A)).status,200);
});

test('registering an existing email answers the same and cannot take over the account',async()=>{
  const w=world();
  const fresh=await w.register('alicia@example.test',PW_ALICE);
  await w.verify(w.tokenFor('verify','alicia@example.test'));
  const again=await w.register('alicia@example.test','Intento-De-Toma-2026!!');
  assert.deepEqual(again,fresh);                                                  // not enumerable
  assert.equal((await w.login('alicia@example.test','Intento-De-Toma-2026!!')).status,401);
  assert.equal((await w.login('alicia@example.test',PW_ALICE)).status,200);       // original intact
});

test('privilege fields sent by the client create no account, no session and no request',async()=>{
  const w=world();
  const alice=await w.onboard('alicia@example.test',PW_ALICE,ORG_A,'member');
  const sessionsBefore=w.sessionCount();
  const privilege=[{role:'owner'},{tenantId:ORG_B},{userId:'user_9'},{sessionVerified:true}];

  for(const extra of privilege){
    const reg=await w.registration({method:'POST',path:'/api/v1/auth/register',trustedSource:SRC,
      body:{email:'intruso@example.test',password:PW_BOB,termsAccepted:true,termsVersion:'v1',countryCode:'VE',...extra}});
    assert.equal(reg.status,422);
    const login=await w.session({method:'POST',path:'/api/v1/auth/login',trustedSource:SRC,
      body:{email:'alicia@example.test',password:PW_ALICE,...extra}});
    assert.equal(login.status,422);
    assert.equal(login.sessionHandle,undefined);
    const prep=await w.rawApi({method:'POST',path:`/api/v1/organizations/${ORG_A}/prepared-requests`,
      authorization:'Bearer '+alice,body:{countryCode:'VE',documentId:DOC_A1,...extra}});
    assert.equal(prep.status,422);
  }
  assert.equal(w.tokenFor('verify','intruso@example.test'),undefined);   // no account was started
  assert.equal(w.sessionCount(),sessionsBefore);                         // no extra session issued
  assert.equal(w.saved.length,0);                                        // nothing was prepared
});
