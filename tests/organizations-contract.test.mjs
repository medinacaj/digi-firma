import test from 'node:test';
import assert from 'node:assert/strict';
import { createOrganizationsContract } from '../server/organizations-contract.mjs';

// Synthetic values only. No real accounts or organizations.
const SRC='verified-ingress';
const PATH='/api/v1/me/organizations';
const HANDLE='synthetic-session-handle-0123456789abcdef';
const ORG_A='10000000-0000-4000-8000-000000000001';
const ORG_B='10000000-0000-4000-8000-000000000002';
const entry=(organizationId,role='member',extra={})=>({organizationId,role,countryCode:'VE',...extra});

function fixture(o={}){
  const calls={guard:[],session:[],list:[]};
  const identityGateway={
    async resolveSession(r){calls.session.push(r);return {active:true,emailVerified:true};},
    ...o.identity
  };
  const membershipGateway={
    async listMemberships(r){calls.list.push(r);return [entry(ORG_A)];},
    ...o.memberships
  };
  const abuseGuard=o.guard??(async v=>{calls.guard.push(v);return true;});
  const handle=createOrganizationsContract({identityGateway,membershipGateway,abuseGuard});
  return {calls,handle,get:(x={})=>handle({method:'GET',path:PATH,trustedSource:SRC,sessionHandle:HANDLE,...x})};
}

test('fail-closed: every dependency is mandatory',()=>{
  const ok={identityGateway:{resolveSession(){}},membershipGateway:{listMemberships(){}},abuseGuard(){}};
  assert.throws(()=>createOrganizationsContract(),/obligatorias/);
  assert.doesNotThrow(()=>createOrganizationsContract(ok));
  for(const bad of [{identityGateway:{}},{identityGateway:undefined},{membershipGateway:{}},{membershipGateway:undefined},{abuseGuard:undefined}]){
    assert.throws(()=>createOrganizationsContract({...ok,...bad}),/obligatorias/,JSON.stringify(Object.keys(bad)));
  }
});

test('only GET on the exact path exists',async()=>{
  const f=fixture();
  for(const [method,path] of [['POST',PATH],['PUT',PATH],['GET',PATH+'?x=1'],['GET',PATH+'/'],['GET','/api/v1/me'],['GET','/api/v1/me/organizations/extra'],['GET',undefined],[undefined,PATH]]){
    assert.equal((await f.handle({method,path,trustedSource:SRC,sessionHandle:HANDLE})).status,404,`${method} ${path}`);
  }
  assert.equal((await f.handle()).status,404);
  assert.equal(f.calls.guard.length,0);
});

test('missing trusted source fails closed before anything is touched',async()=>{
  for(const trustedSource of [undefined,null,'',42,{}]){
    const f=fixture();
    const r=await f.get({trustedSource});
    assert.equal(r.status,503);
    assert.deepEqual(r.body,{code:'IDENTITY_UNAVAILABLE'});
    for(const key of Object.keys(f.calls))assert.equal(f.calls[key].length,0,key);
  }
});

test('no or malformed session handle is 401 and touches nothing',async()=>{
  const f=fixture();
  for(const sessionHandle of [undefined,null,'',42,'short','has space and !!! chars 0123456789']){
    const r=await f.get({sessionHandle});
    assert.equal(r.status,401);
    assert.deepEqual(r.body,{code:'NO_SESSION'});
  }
  for(const key of Object.keys(f.calls))assert.equal(f.calls[key].length,0,key);
});

test('memberships are never listed without an active, email-verified session',async()=>{
  for(const [state,status] of [
    [null,401],[undefined,401],[false,401],['active',401],[{active:false},401],[{active:'true',emailVerified:true},401],
    [{active:true},401],[{active:true,emailVerified:false},403]
  ]){
    const f=fixture({identity:{resolveSession:async()=>state}});
    const r=await f.get();
    assert.equal(r.status,status,JSON.stringify(state));
    assert.equal(f.calls.list.length,0,JSON.stringify(state));
    assert.equal(r.body.organizations,undefined);
  }
});

test('success: only id and role per organization, sorted, with no provider extras',async()=>{
  const f=fixture({memberships:{listMemberships:async r=>{
    f.calls.list.push(r);
    return [
      entry(ORG_B,'admin',{name:'Empresa B',email:'dueno@example.test',userId:'user_9',internal:{secret:1}}),
      entry(ORG_A,'auditor',{name:'Empresa A'})
    ];
  }}});
  const r=await f.get();
  assert.equal(r.status,200);
  assert.deepEqual(r.body,{code:'OK',organizations:[{organizationId:ORG_A,role:'auditor'},{organizationId:ORG_B,role:'admin'}]});
  assert.equal(r.headers['cache-control'],'no-store');
  assert.doesNotMatch(JSON.stringify(r),/Empresa|dueno|user_9|secret|internal|name|email|countryCode/);
  // The provider is asked about the session only; no client-chosen user or organization.
  assert.deepEqual(f.calls.list,[{sessionHandle:HANDLE}]);
  assert.deepEqual(f.calls.session,[{sessionHandle:HANDLE}]);
  assert.deepEqual(f.calls.guard,[{action:'organizations',trustedSource:SRC}]);
});

test('a signed-in person without memberships gets an empty list, not an error',async()=>{
  const f=fixture({memberships:{listMemberships:async()=>[]}});
  const r=await f.get();
  assert.equal(r.status,200);
  assert.deepEqual(r.body,{code:'OK',organizations:[]});
});

test('every role of the domain is accepted and nothing else',async()=>{
  for(const role of ['owner','admin','member','auditor']){
    const f=fixture({memberships:{listMemberships:async()=>[entry(ORG_A,role)]}});
    assert.equal((await f.get()).body.organizations[0].role,role);
  }
});

test('a malformed provider answer fails the whole response closed; no partial list leaks',async()=>{
  const good=entry(ORG_A);
  const cases={
    'no es lista':{ok:true},
    'null':null,
    'entrada no objeto':[good,'x'],
    'entrada null':[good,null],
    'id inválido':[good,entry('not-a-uuid')],
    'id con mayúsculas':[good,entry('A0000000-0000-4000-8000-00000000000A')],
    'rol desconocido':[good,entry(ORG_B,'root')],
    'rol en mayúsculas':[good,entry(ORG_B,'OWNER')],
    'rol ausente':[good,{organizationId:ORG_B,countryCode:'VE'}],
    'fuera de VE':[good,entry(ORG_B,'member',{countryCode:'CO'})],
    'país ausente':[good,{organizationId:ORG_B,role:'member'}],
    'duplicada':[good,entry(ORG_A,'admin')],
    'más de 100':Array.from({length:101},(_,i)=>entry('10000000-0000-4000-8000-'+String(i).padStart(12,'0')))
  };
  for(const [label,value] of Object.entries(cases)){
    const f=fixture({memberships:{listMemberships:async()=>value}});
    const r=await f.get();
    assert.equal(r.status,503,label);
    assert.deepEqual(r.body,{code:'IDENTITY_UNAVAILABLE'},label);
    assert.equal(JSON.stringify(r).includes(ORG_A),false,label);
  }
});

test('rate limit precedes the session lookup; provider failures are generic',async()=>{
  const limited=fixture({guard:async()=>false});
  const r=await limited.get();
  assert.equal(r.status,429);
  assert.deepEqual(r.body,{code:'RATE_LIMITED'});
  assert.equal(limited.calls.session.length,0);
  assert.equal((await fixture({guard:async()=>'yes'}).get()).status,429);

  for(const o of [
    {identity:{resolveSession:async()=>{throw new Error('SQL DETAIL private@example.test');}}},
    {memberships:{listMemberships:async()=>{throw new Error('DB creds leaked');}}}
  ]){
    const x=await fixture(o).get();
    assert.equal(x.status,503);
    assert.doesNotMatch(JSON.stringify(x),/SQL|DB creds|example\.test/);
  }
});

test('every reply, including the nested list, is frozen, uncacheable and carries no set-cookie',async()=>{
  const f=fixture();
  for(const r of [await f.get(),await f.get({sessionHandle:undefined}),await f.handle({})]){
    assert.ok(Object.isFrozen(r)&&Object.isFrozen(r.body)&&Object.isFrozen(r.headers));
    assert.equal(r.headers['cache-control'],'no-store');
    assert.equal(r.headers['set-cookie'],undefined);
  }
  const ok=await f.get();
  assert.ok(Object.isFrozen(ok.body.organizations)&&ok.body.organizations.every(Object.isFrozen));
});
