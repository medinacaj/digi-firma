import test from 'node:test';
import assert from 'node:assert/strict';
import { ORG_A, ORG_B, REQ_A1, REQ_B1, INVITE_TTL, PW_ALICE, PW_BOB, world } from './helpers/identity-world.mjs';

// Integration of registration, session, API and invitation contracts. The provider
// double (tests/helpers/identity-world.mjs) is NOT a production provider.
// Accounts are numbered in creation order: the first is user_1, the second user_2.
const GUEST='firmante@example.test';
const PW_GUEST='Firmante-Ejemplo-2026-Tres!';

async function twoPeople(w){
  const alice=await w.onboard('alicia@example.test',PW_ALICE,ORG_A,'member');   // user_1, author of REQ_A1
  const bob=await w.onboard('roberto@example.test',PW_BOB,ORG_B,'member');      // user_2, author of REQ_B1
  return {alice,bob};
}

test('full journey: invite, register, verify, sign in, redeem; the invitation is single use',async()=>{
  const w=world();
  const {alice}=await twoPeople(w);

  const sent=await w.invite(alice,ORG_A,REQ_A1,GUEST);
  assert.equal(sent.status,202);
  assert.deepEqual(sent.body,{code:'INVITATION_SENT'});
  const token=w.tokenFor('invite',GUEST);
  assert.ok(token,'the provider (not the contract) holds and mails the token');
  assert.doesNotMatch(JSON.stringify(sent),new RegExp(token));

  // Holding the link without being signed in grants nothing.
  assert.equal((await w.redeem(undefined,token)).status,401);
  assert.equal((await w.redeem('forged-handle-0123456789abcdef-xyz',token)).status,401);  // well-formed but forged: no live session
  assert.equal(w.signerGrants.length,0);

  // The invitee must register, verify the address and sign in first.
  const guest=await w.onboardGuest(GUEST,PW_GUEST);
  const accepted=await w.redeem(guest,token);
  assert.equal(accepted.status,200);
  assert.deepEqual(accepted.body,{code:'INVITATION_ACCEPTED'});
  assert.deepEqual(w.signerGrants,[{email:GUEST,organizationId:ORG_A,requestId:REQ_A1}]);

  // One use only.
  const replay=await w.redeem(guest,token);
  assert.equal(replay.status,400);
  assert.deepEqual(replay.body,{code:'INVALID_INVITATION'});
  assert.equal(w.signerGrants.length,1);
});

test('accepting an invitation is not organization membership',async()=>{
  const w=world();
  const {alice}=await twoPeople(w);
  await w.invite(alice,ORG_A,REQ_A1,GUEST);
  const guest=await w.onboardGuest(GUEST,PW_GUEST);
  assert.equal((await w.redeem(guest,w.tokenFor('invite',GUEST))).status,200);
  // The guest still cannot list the organization's documents or invite anyone.
  assert.equal((await w.listDocs(guest,ORG_A)).status,401);
  assert.equal((await w.invite(guest,ORG_A,REQ_A1,'otro@example.test')).status,401);
});

test('a different signed-in person cannot use the link, and the failed attempt does not burn it',async()=>{
  const w=world();
  const {alice,bob}=await twoPeople(w);
  await w.invite(alice,ORG_A,REQ_A1,GUEST);
  const token=w.tokenFor('invite',GUEST);

  const wrong=await w.redeem(bob,token);       // verified, signed in, but not the invited address
  assert.equal(wrong.status,400);
  assert.deepEqual(wrong.body,{code:'INVALID_INVITATION'});
  assert.equal(w.signerGrants.length,0);

  const guest=await w.onboardGuest(GUEST,PW_GUEST);
  assert.equal((await w.redeem(guest,token)).status,200);
  assert.deepEqual(w.signerGrants.map(g=>g.email),[GUEST]);
});

test('an invitee without a verified address cannot sign in, so cannot redeem',async()=>{
  const w=world();
  const {alice}=await twoPeople(w);
  await w.invite(alice,ORG_A,REQ_A1,GUEST);
  assert.equal((await w.register(GUEST,PW_GUEST)).status,202);     // registered, address NOT verified
  const denied=await w.login(GUEST,PW_GUEST);
  assert.equal(denied.status,403);
  assert.equal(denied.sessionHandle,undefined);
  assert.equal((await w.redeem(denied.sessionHandle,w.tokenFor('invite',GUEST))).status,401);
  assert.equal(w.signerGrants.length,0);
});

test('expired invitations and revoked sessions cannot redeem',async()=>{
  const w=world();
  const {alice}=await twoPeople(w);
  await w.invite(alice,ORG_A,REQ_A1,GUEST);
  const token=w.tokenFor('invite',GUEST);

  const revoked=await w.onboardGuest(GUEST,PW_GUEST);
  assert.equal((await w.logout(revoked)).status,200);
  assert.equal((await w.redeem(revoked,token)).status,401);          // signed out: no session

  const fresh=(await w.login(GUEST,PW_GUEST)).sessionHandle;
  w.advance(INVITE_TTL);                                              // sessions expire sooner: sign in again
  const later=(await w.login(GUEST,PW_GUEST)).sessionHandle;
  assert.notEqual(fresh,later);
  const expired=await w.redeem(later,token);
  assert.equal(expired.status,400);
  assert.deepEqual(expired.body,{code:'INVALID_INVITATION'});
  assert.equal(w.signerGrants.length,0);
});

test('nobody can invite across organizations or on requests they cannot manage',async()=>{
  const w=world();
  const {alice,bob}=await twoPeople(w);
  const outboxCount=()=>['a@example.test','b@example.test','c@example.test','d@example.test'].filter(e=>w.tokenFor('invite',e)).length;

  assert.equal((await w.invite(bob,ORG_A,REQ_A1,'a@example.test')).status,404);     // other org's request
  assert.equal((await w.invite(alice,ORG_B,REQ_B1,'b@example.test')).status,404);   // other org's path
  assert.equal((await w.invite(alice,ORG_A,REQ_B1,'c@example.test')).status,404);   // foreign request id, own org path
  assert.equal((await w.invite(undefined,ORG_A,REQ_A1,'d@example.test')).status,401);
  assert.equal(outboxCount(),0,'no message may be generated for any denied attempt');

  // The answers are the same 404 as for a request that does not exist.
  const missing=await w.invite(alice,ORG_A,'40000000-0000-4000-8000-0000000000ff','a@example.test');
  const foreign=await w.invite(bob,ORG_A,REQ_A1,'a@example.test');
  assert.deepEqual(foreign,missing);
});

test('closed requests accept no invitations, and a member cannot invite on a colleague\'s request',async()=>{
  const w=world();
  const {alice}=await twoPeople(w);
  w.requests.find(r=>r.id===REQ_A1).status='cancelled';
  assert.equal((await w.invite(alice,ORG_A,REQ_A1,GUEST)).status,404);
  assert.equal(w.tokenFor('invite',GUEST),undefined);

  w.requests.find(r=>r.id===REQ_A1).status='draft';
  w.requests.find(r=>r.id===REQ_A1).createdBy='someone_else';            // alice no longer the author
  assert.equal((await w.invite(alice,ORG_A,REQ_A1,GUEST)).status,404);
});

test('the invite answer is the same for registered and unregistered addresses',async()=>{
  const w=world();
  const {alice}=await twoPeople(w);
  const known=await w.invite(alice,ORG_A,REQ_A1,'roberto@example.test');   // already has an account
  const unknown=await w.invite(alice,ORG_A,REQ_A1,'desconocido@example.test');
  assert.deepEqual(known,unknown);
});
