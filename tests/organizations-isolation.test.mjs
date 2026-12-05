import test from 'node:test';
import assert from 'node:assert/strict';
import { ORG_A, ORG_B, REQ_A1, TTL, PW_ALICE, PW_BOB, world } from './helpers/identity-world.mjs';

// Integration of session, API, invitation and organizations contracts. The provider
// double (tests/helpers/identity-world.mjs) is NOT a production provider.
const GUEST='firmante@example.test';
const PW_GUEST='Firmante-Ejemplo-2026-Tres!';

test('each person lists only their own organization and role, consistent with what the API allows',async()=>{
  const w=world();
  const alice=await w.onboard('alicia@example.test',PW_ALICE,ORG_A,'member');
  const bob=await w.onboard('roberto@example.test',PW_BOB,ORG_B,'admin');

  const a=await w.myOrganizations(alice),b=await w.myOrganizations(bob);
  assert.deepEqual(a.body,{code:'OK',organizations:[{organizationId:ORG_A,role:'member'}]});
  assert.deepEqual(b.body,{code:'OK',organizations:[{organizationId:ORG_B,role:'admin'}]});
  assert.doesNotMatch(JSON.stringify(a),new RegExp(ORG_B));
  assert.doesNotMatch(JSON.stringify(b),new RegExp(ORG_A));

  // The listed context is exactly where the API lets each person in; the other is a 404.
  assert.equal((await w.listDocs(alice,ORG_A)).status,200);
  assert.equal((await w.listDocs(alice,ORG_B)).status,404);
  assert.equal((await w.listDocs(bob,ORG_B)).status,200);
  assert.equal((await w.listDocs(bob,ORG_A)).status,404);
});

test('a signed-in guest without membership sees an empty list, even after accepting an invitation',async()=>{
  const w=world();
  const alice=await w.onboard('alicia@example.test',PW_ALICE,ORG_A,'member');
  await w.invite(alice,ORG_A,REQ_A1,GUEST);
  const guest=await w.onboardGuest(GUEST,PW_GUEST);
  assert.deepEqual((await w.myOrganizations(guest)).body,{code:'OK',organizations:[]});
  assert.equal((await w.redeem(guest,w.tokenFor('invite',GUEST))).status,200);
  assert.deepEqual((await w.myOrganizations(guest)).body,{code:'OK',organizations:[]});   // access to one request is not membership
});

test('no session, a forged handle or an unverified account never see any organization',async()=>{
  const w=world();
  await w.onboard('alicia@example.test',PW_ALICE,ORG_A,'member');
  for(const handle of [undefined,'','short','forged-handle-0123456789abcdef-xyz']){
    const r=await w.myOrganizations(handle);
    assert.equal(r.status,401);
    assert.equal(r.body.organizations,undefined);
  }
  assert.equal((await w.register('dario@example.test',PW_BOB)).status,202);
  w.grant('dario@example.test',ORG_A,'admin');                         // membership exists, address NOT verified
  const denied=await w.login('dario@example.test',PW_BOB);
  assert.equal(denied.status,403);
  assert.equal((await w.myOrganizations(denied.sessionHandle)).status,401);
});

test('sign-out, expiry and account recovery all end the ability to list organizations',async()=>{
  const w=world();
  const first=await w.onboard('alicia@example.test',PW_ALICE,ORG_A,'member');
  assert.equal((await w.myOrganizations(first)).status,200);
  assert.equal((await w.logout(first)).status,200);
  assert.equal((await w.myOrganizations(first)).status,401);

  const second=(await w.login('alicia@example.test',PW_ALICE)).sessionHandle;
  w.advance(TTL);
  assert.equal((await w.myOrganizations(second)).status,401);

  const third=(await w.login('alicia@example.test',PW_ALICE)).sessionHandle;
  await w.recover('alicia@example.test');
  assert.equal((await w.confirm(w.tokenFor('recovery','alicia@example.test'),'Nueva-Clave-Ejemplo-2026!')).status,200);
  assert.equal((await w.myOrganizations(third)).status,401);           // recovery revoked prior sessions
});

test('the role comes from the provider record and follows its changes; the client cannot influence it',async()=>{
  const w=world();
  const alice=await w.onboard('alicia@example.test',PW_ALICE,ORG_A,'member');
  assert.equal((await w.myOrganizations(alice)).body.organizations[0].role,'member');
  w.grant('alicia@example.test',ORG_A,'auditor');                      // provider-side change
  assert.equal((await w.myOrganizations(alice)).body.organizations[0].role,'auditor');
  // Nothing the client sends reaches the provider: only the session handle does.
  const spoof=await w.organizations({method:'GET',path:'/api/v1/me/organizations',trustedSource:'verified-ingress',
    sessionHandle:alice,body:{role:'owner',organizationId:ORG_B},query:{organizationId:ORG_B}});
  assert.deepEqual(spoof.body.organizations,[{organizationId:ORG_A,role:'auditor'}]);
});
