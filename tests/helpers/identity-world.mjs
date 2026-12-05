import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { createRegistrationContract } from '../../server/registration-contract.mjs';
import { createSessionContract } from '../../server/session-contract.mjs';
import { createApiContract } from '../../server/api-contract.mjs';
import { createInvitationContract } from '../../server/invitation-contract.mjs';
import { createOrganizationsContract } from '../../server/organizations-contract.mjs';

// Shared fixture: the three backend contracts wired over ONE in-memory identity
// provider double. The double exists only in this test: it stores plaintext
// passwords and has no hashing, persistence or real email. A production
// provider must be a reviewed service. All identities are synthetic.
export const SRC='verified-ingress';
export const TTL=15*60*1000;
export const ORG_A='10000000-0000-4000-8000-000000000001';
export const ORG_B='10000000-0000-4000-8000-000000000002';
export const DOC_A1='30000000-0000-4000-8000-0000000000a1';
export const DOC_A2='30000000-0000-4000-8000-0000000000a2';
export const DOC_B1='30000000-0000-4000-8000-0000000000b1';
export const PW_ALICE='Alicia-Ejemplo-2026-Uno!';
export const PW_BOB='Roberto-Ejemplo-2026-Dos!';
export const REQ_A1='40000000-0000-4000-8000-0000000000a1'; // ORG_A, author user_1 (first account created)
export const REQ_B1='40000000-0000-4000-8000-0000000000b1'; // ORG_B, author user_2 (second account created)
export const INVITE_TTL=7*24*60*60*1000;

export function world(){
  let now=1_000_000;
  const accounts=new Map(),memberships=new Map(),sessions=new Map();
  const verifyTokens=new Map(),recoveryTokens=new Map(),outbox=[];
  const invites=new Map(),signerGrants=[];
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
  // The actor is derived ONLY from the provider's live session and its membership
  // record, never from request fields. A signed-in guest without membership has none.
  const actorFor=handle=>{
    const s=live(handle);
    if(!s)throw new Error('no session');
    const acct=accounts.get(s.email),m=memberships.get(s.email);
    if(!m)throw new Error('no membership');
    return {id:acct.id,tenantId:m.orgId,role:m.role,sessionVerified:acct.verified===true};
  };
  const api=createApiContract({
    // The adapter would map a cookie to this bearer.
    verifyBearer:async handle=>actorFor(handle),
    repository:{
      listDocuments:async org=>docs.filter(d=>d.tenantId===org),
      getDocument:async({organizationId,documentId})=>docs.find(d=>d.tenantId===organizationId&&d.id===documentId),
      savePreparedRequest:async d=>{saved.push(d);}
    }
  });

  // Invitation provider double. Rules a real provider must also enforce: single use,
  // expiry, binding to the invited address, no token burn on a wrong-address attempt,
  // and a grant limited to the invited request (never organization membership).
  const requests=[
    {id:REQ_A1,tenantId:ORG_A,createdBy:'user_1',status:'draft',countryCode:'VE',legalJurisdiction:'VE',demoOnly:true},
    {id:REQ_B1,tenantId:ORG_B,createdBy:'user_2',status:'draft',countryCode:'VE',legalJurisdiction:'VE',demoOnly:true}
  ];
  const invitationGateway={
    async createInvitation({organizationId,requestId,invitedBy,inviteeEmail}){
      const token=opaque();
      invites.set(token,{organizationId,requestId,invitedBy,inviteeEmail,expires:now+INVITE_TTL,used:false});
      outbox.push({kind:'invite',to:inviteeEmail,token});
      return true;
    },
    async redeemInvitation({token,sessionHandle}){
      const inv=invites.get(token),s=live(sessionHandle);
      if(!inv||!s||inv.used||now>=inv.expires)return false;
      if(!accounts.get(s.email)?.verified||s.email!==inv.inviteeEmail)return false; // token stays usable
      inv.used=true;
      signerGrants.push({email:s.email,organizationId:inv.organizationId,requestId:inv.requestId});
      return true;
    }
  };
  const invitations=createInvitationContract({
    identityGateway,invitationGateway,abuseGuard,
    repository:{getRequest:async({organizationId,requestId})=>requests.find(r=>r.tenantId===organizationId&&r.id===requestId)},
    resolveActor:async({sessionHandle})=>actorFor(sessionHandle)
  });

  // Membership provider double: records come from the provider keyed by the live
  // session's account, never from anything the client sends.
  const membershipGateway={
    async listMemberships({sessionHandle}){
      const s=live(sessionHandle),m=s&&memberships.get(s.email);
      return m?[{organizationId:m.orgId,role:m.role,countryCode:'VE'}]:[];
    }
  };
  const organizations=createOrganizationsContract({identityGateway,membershipGateway,abuseGuard});

  const w={
    registration,session,invitations,organizations,rawApi:api,requests,signerGrants,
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
    myOrganizations:sessionHandle=>organizations({method:'GET',path:'/api/v1/me/organizations',trustedSource:SRC,sessionHandle}),
    invite:(sessionHandle,org,requestId,inviteeEmail)=>invitations({method:'POST',
      path:`/api/v1/organizations/${org}/requests/${requestId}/invitations`,trustedSource:SRC,sessionHandle,body:{inviteeEmail}}),
    redeem:(sessionHandle,token)=>invitations({method:'POST',path:'/api/v1/invitations/redeem',trustedSource:SRC,sessionHandle,body:{token}}),
    // A guest registers, verifies and signs in but has NO organization membership.
    async onboardGuest(email,password){
      assert.equal((await w.register(email,password)).status,202);
      assert.equal((await w.verify(w.tokenFor('verify',email))).status,200);
      const r=await w.login(email,password);
      assert.equal(r.status,200);
      return r.sessionHandle;
    },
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

