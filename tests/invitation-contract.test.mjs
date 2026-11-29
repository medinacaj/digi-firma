import test from 'node:test';
import assert from 'node:assert/strict';
import { createInvitationContract } from '../server/invitation-contract.mjs';

// Synthetic values only. No real accounts, emails or credentials.
const SRC='verified-ingress';
const ORG='10000000-0000-4000-8000-000000000001';
const OTHER_ORG='10000000-0000-4000-8000-000000000002';
const REQ='40000000-0000-4000-8000-000000000001';
const HANDLE='synthetic-session-handle-0123456789abcdef';
const TOKEN='synthetic-invitation-token-0123456789abcdef';
const invitee='firmante@example.test';
const actor={id:'user_1',tenantId:ORG,role:'member',sessionVerified:true};
const request={id:REQ,tenantId:ORG,createdBy:'user_1',status:'draft',countryCode:'VE',legalJurisdiction:'VE',demoOnly:true};
const createPath=(org=ORG,req=REQ)=>`/api/v1/organizations/${org}/requests/${req}/invitations`;
const REDEEM='/api/v1/invitations/redeem';

function fixture(o={}){
  const calls={guard:[],actor:[],request:[],session:[],create:[],redeem:[]};
  const identityGateway={
    async resolveSession(r){calls.session.push(r);return {active:true,emailVerified:true};},
    ...o.identity
  };
  const invitationGateway={
    async createInvitation(r){calls.create.push(r);return true;},
    async redeemInvitation(r){calls.redeem.push(r);return true;},
    ...o.invitations
  };
  const repository={async getRequest(r){calls.request.push(r);return request;},...o.repository};
  const resolveActor=o.resolveActor??(async r=>{calls.actor.push(r);return actor;});
  const abuseGuard=o.guard??(async v=>{calls.guard.push(v);return true;});
  const handle=createInvitationContract({identityGateway,invitationGateway,repository,resolveActor,abuseGuard});
  return {
    calls,handle,
    invite:(body={inviteeEmail:invitee},x={})=>handle({method:'POST',path:createPath(),body,trustedSource:SRC,sessionHandle:HANDLE,...x}),
    redeem:(body={token:TOKEN},x={})=>handle({method:'POST',path:REDEEM,body,trustedSource:SRC,sessionHandle:HANDLE,...x})
  };
}

test('fail-closed: every dependency is mandatory',()=>{
  const ok={
    identityGateway:{resolveSession(){}},
    invitationGateway:{createInvitation(){},redeemInvitation(){}},
    repository:{getRequest(){}},
    resolveActor(){},abuseGuard(){}
  };
  assert.throws(()=>createInvitationContract(),/obligatorias/);
  assert.doesNotThrow(()=>createInvitationContract(ok));
  for(const bad of [
    {identityGateway:{}},{identityGateway:undefined},
    {invitationGateway:{createInvitation(){}}},{invitationGateway:{redeemInvitation(){}}},{invitationGateway:undefined},
    {repository:{}},{repository:undefined},{resolveActor:undefined},{abuseGuard:undefined}
  ]){
    assert.throws(()=>createInvitationContract({...ok,...bad}),/obligatorias/,JSON.stringify(Object.keys(bad)));
  }
});

test('only the two documented routes exist; malformed identifiers and query strings are 404',async()=>{
  const f=fixture();
  const call=(method,path)=>f.handle({method,path,trustedSource:SRC,sessionHandle:HANDLE,body:{}});
  assert.equal((await call('GET',createPath())).status,404);
  assert.equal((await call('GET',REDEEM)).status,404);
  assert.equal((await call('POST','/api/v1/invitations')).status,404);
  assert.equal((await call('POST',createPath()+'?x=1')).status,404);
  assert.equal((await call('POST',createPath('not-a-uuid'))).status,404);
  assert.equal((await call('POST',createPath(ORG,'../../etc'))).status,404);
  // El UUID de prueba solo tiene dígitos; usar uno con letras para comprobar las mayúsculas.
  assert.equal((await call('POST',createPath('a0000000-0000-4000-8000-00000000000a'))).status,422);
  assert.equal((await call('POST',createPath('A0000000-0000-4000-8000-00000000000A'))).status,404);
  assert.equal((await f.handle()).status,404);
  assert.equal(f.calls.guard.length,0);
});

test('missing trusted source fails closed on both routes before anything is touched',async()=>{
  for(const trustedSource of [undefined,null,'',42,{}]){
    const f=fixture();
    for(const r of [await f.invite(undefined,{trustedSource}),await f.redeem(undefined,{trustedSource})]){
      assert.equal(r.status,503);
      assert.deepEqual(r.body,{code:'IDENTITY_UNAVAILABLE'});
    }
    for(const key of Object.keys(f.calls))assert.equal(f.calls[key].length,0,key);
  }
});

test('create: authorized member invites; provider receives only server-derived identifiers',async()=>{
  const f=fixture();
  const r=await f.invite({inviteeEmail:'  FIRMANTE@Example.TEST '});
  assert.equal(r.status,202);
  assert.deepEqual(r.body,{code:'INVITATION_SENT'});
  assert.equal(r.headers['cache-control'],'no-store');
  assert.deepEqual(f.calls.create,[{organizationId:ORG,requestId:REQ,invitedBy:'user_1',inviteeEmail:invitee}]);
  assert.deepEqual(f.calls.actor,[{sessionHandle:HANDLE}]);
  assert.deepEqual(f.calls.request,[{organizationId:ORG,requestId:REQ}]);
  assert.doesNotMatch(JSON.stringify(r),/firmante|token|user_1|example\.test/i);
});

test('create: antiabuse is consulted by source first, then per inviter, before any provider call',async()=>{
  const f=fixture();
  await f.invite();
  assert.deepEqual(f.calls.guard,[
    {action:'invite-create',trustedSource:SRC},
    {action:'invite-create',trustedSource:SRC,subject:'user_1'}
  ]);
  for(const limitedAt of [0,1]){
    let n=0;
    const g=fixture({guard:async()=>n++!==limitedAt});
    const r=await g.invite();
    assert.equal(r.status,429,'limited at '+limitedAt);
    assert.deepEqual(r.body,{code:'RATE_LIMITED'});
    assert.equal(g.calls.create.length,0);
    if(limitedAt===0)assert.equal(g.calls.actor.length,0,'source limit must precede actor lookup');
  }
});

test('create: no or malformed session handle is 401 and touches nothing',async()=>{
  const f=fixture();
  for(const sessionHandle of [undefined,null,'',42,'short','has space and !!! chars 0123456789']){
    const r=await f.invite(undefined,{sessionHandle});
    assert.equal(r.status,401);
    assert.deepEqual(r.body,{code:'NO_SESSION'});
  }
  for(const key of Object.keys(f.calls))assert.equal(f.calls[key].length,0,key);
});

test('create: exact body only; client-chosen organization, request, role or inviter are rejected',async()=>{
  const f=fixture();
  for(const body of [
    null,[],'x',{},{inviteeEmail:invitee,role:'owner'},{inviteeEmail:invitee,organizationId:OTHER_ORG},
    {inviteeEmail:invitee,requestId:REQ},{inviteeEmail:invitee,invitedBy:'user_9'},
    {inviteeEmail:'not-email'},{inviteeEmail:'a@bad..test'},{inviteeEmail:42},{inviteeEmail:'\u0000x@example.test'},{email:invitee}
  ]){
    const r=await f.invite(body);
    assert.equal(r.status,422,JSON.stringify(body));
    assert.deepEqual(r.body,{code:'INVALID_INVITATION'});
  }
  assert.equal(f.calls.guard.length,0);
  assert.equal(f.calls.actor.length,0);
  assert.equal(f.calls.create.length,0);
});

test('create: the actor must come from a verified session; failures are 401 and generic',async()=>{
  for(const resolveActor of [
    async()=>null,async()=>undefined,async()=>({...actor,sessionVerified:false}),
    async()=>({...actor,sessionVerified:'yes'}),async()=>{throw new Error('SQL DETAIL private@example.test');}
  ]){
    const f=fixture({resolveActor});
    const r=await f.invite();
    assert.equal(r.status,401);
    assert.deepEqual(r.body,{code:'NO_SESSION'});
    assert.doesNotMatch(JSON.stringify(r),/SQL|example\.test/);
    assert.equal(f.calls.create.length,0);
  }
});

test('create: other organizations are indistinguishable from nonexistent and never reach the repository',async()=>{
  const f=fixture();
  const r=await f.invite(undefined,{path:createPath(OTHER_ORG)});
  assert.equal(r.status,404);
  assert.deepEqual(r.body,{code:'NOT_FOUND'});
  assert.equal(f.calls.request.length,0);
  assert.equal(f.calls.create.length,0);
});

test('create: missing, foreign, unmanageable or closed requests all answer the same 404',async()=>{
  const cases={
    inexistente:undefined,
    'de otra organización (repositorio con fuga)':{...request,tenantId:OTHER_ORG},
    'de otro autor y el actor es member':{...request,createdBy:'someone_else'},
    'cancelada':{...request,status:'cancelled'},
    'ya configurada como firmada':{...request,status:'signed'},
    'fuera de VE':{...request,countryCode:'CO'}
  };
  const replies=[];
  for(const [label,value] of Object.entries(cases)){
    const f=fixture({repository:{getRequest:async()=>value}});
    const r=await f.invite();
    assert.equal(r.status,404,label);
    assert.equal(f.calls.create.length,0,label);
    replies.push(JSON.stringify(r));
  }
  assert.equal(new Set(replies).size,1);
  // An auditor can read but never manage, so cannot invite.
  const auditor=fixture({resolveActor:async()=>({...actor,id:'user_a',role:'auditor'})});
  assert.equal((await auditor.invite()).status,404);
});

test('create: managers may invite on any request in their organization; configured requests are invitable',async()=>{
  const admin=fixture({resolveActor:async()=>({...actor,id:'user_admin',role:'admin'}),
    repository:{getRequest:async()=>({...request,createdBy:'someone_else',status:'configured'})}});
  const r=await admin.invite();
  assert.equal(r.status,202);
  assert.equal(admin.calls.create[0].invitedBy,'user_admin');
});

test('create: the answer never reveals whether the invitee already has an account',async()=>{
  const outcomes=[true,false,undefined,{status:'existing'},{status:'new'}];
  const replies=[];
  for(const value of outcomes){
    const f=fixture({invitations:{createInvitation:async()=>value}});
    replies.push(JSON.stringify(await f.invite()));
  }
  assert.equal(new Set(replies).size,1);
  assert.deepEqual(JSON.parse(replies[0]).body,{code:'INVITATION_SENT'});
});

test('create: provider and repository failures fail closed without details',async()=>{
  for(const o of [
    {invitations:{createInvitation:async()=>{throw new Error('SMTP creds leaked');}}},
    {repository:{getRequest:async()=>{throw new Error('SQL DETAIL private@example.test');}}}
  ]){
    const f=fixture(o);
    const r=await f.invite();
    assert.equal(r.status,503);
    assert.deepEqual(r.body,{code:'IDENTITY_UNAVAILABLE'});
    assert.doesNotMatch(JSON.stringify(r),/SMTP|SQL|example\.test/);
  }
});

test('redeem: an active, email-verified session is required, and the provider checks the invited address',async()=>{
  const f=fixture();
  const r=await f.redeem();
  assert.equal(r.status,200);
  assert.deepEqual(r.body,{code:'INVITATION_ACCEPTED'});
  assert.deepEqual(f.calls.session,[{sessionHandle:HANDLE}]);
  assert.deepEqual(f.calls.redeem,[{token:TOKEN,sessionHandle:HANDLE}]);
  assert.deepEqual(f.calls.guard,[{action:'invite-redeem',trustedSource:SRC}]);
  assert.doesNotMatch(JSON.stringify(r),/synthetic|token|organization|request/i);
});

test('redeem: the invitation alone never grants access; without a verified session the provider is never called',async()=>{
  for(const [state,status] of [
    [null,401],[undefined,401],[false,401],['active',401],[{active:false},401],[{active:'true',emailVerified:true},401],
    [{active:true},401],[{active:true,emailVerified:false},403]
  ]){
    const f=fixture({identity:{resolveSession:async()=>state}});
    const r=await f.redeem();
    assert.equal(r.status,status,JSON.stringify(state));
    assert.equal(f.calls.redeem.length,0,JSON.stringify(state));
  }
  const noSession=fixture();
  for(const sessionHandle of [undefined,'','short']){
    const r=await noSession.redeem(undefined,{sessionHandle});
    assert.equal(r.status,401);
    assert.deepEqual(r.body,{code:'NO_SESSION'});
  }
  assert.equal(noSession.calls.session.length,0);
  assert.equal(noSession.calls.redeem.length,0);
});

test('redeem: malformed bodies and tokens are rejected before antiabuse or provider',async()=>{
  const f=fixture();
  for(const body of [null,[],{},{token:TOKEN,role:'owner'},{token:'short'},{token:'bad token with spaces 0123456789'},{token:42},{tok:TOKEN}]){
    const r=await f.redeem(body);
    assert.equal(r.status,422,JSON.stringify(body));
    assert.deepEqual(r.body,{code:'INVALID_INVITATION'});
  }
  assert.equal(f.calls.guard.length,0);
  assert.equal(f.calls.session.length,0);
  assert.equal(f.calls.redeem.length,0);
});

test('redeem: unknown, expired, used, or wrong-address invitations are one indistinguishable 400',async()=>{
  const replies=[];
  for(const value of [false,undefined,null,0,'ok',1,{accepted:true},'true']){
    const f=fixture({invitations:{redeemInvitation:async()=>value}});
    const r=await f.redeem();
    assert.equal(r.status,400,JSON.stringify(value));
    replies.push(JSON.stringify(r));
  }
  assert.equal(new Set(replies).size,1);
  assert.deepEqual(JSON.parse(replies[0]).body,{code:'INVALID_INVITATION'});
});

test('redeem: rate limit precedes the session lookup; provider failure is generic',async()=>{
  const limited=fixture({guard:async()=>false});
  const r=await limited.redeem();
  assert.equal(r.status,429);
  assert.equal(limited.calls.session.length,0);
  for(const identity of [{resolveSession:async()=>{throw new Error('SQL boom');}}]){
    const f=fixture({identity});
    const x=await f.redeem();
    assert.equal(x.status,503);
    assert.doesNotMatch(JSON.stringify(x),/SQL|boom/);
  }
  const broken=fixture({invitations:{redeemInvitation:async()=>{throw new Error('token store down');}}});
  const y=await broken.redeem();
  assert.equal(y.status,503);
  assert.doesNotMatch(JSON.stringify(y),/token store/);
});

test('every reply is frozen, uncacheable and carries no set-cookie',async()=>{
  const f=fixture();
  for(const r of [await f.invite(),await f.redeem(),await f.invite(null),await f.handle({})]){
    assert.ok(Object.isFrozen(r)&&Object.isFrozen(r.body)&&Object.isFrozen(r.headers));
    assert.equal(r.headers['cache-control'],'no-store');
    assert.equal(r.headers['set-cookie'],undefined);
  }
});
