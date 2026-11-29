// Backend boundary for "which organizations can this signed-in person act in".
// NOT an HTTP server or session issuer. Never bundle into Pages. A trusted server
// must supply reviewed gateways and antiabuse protection, and derive `trustedSource`
// and `sessionHandle` from validated ingress (e.g. an HttpOnly cookie).
//
// Principles:
//  - Nothing is listed without an active, email-verified session; the provider is
//    asked about the session only, never about a client-chosen user or organization.
//  - Only whitelisted fields leave this boundary: organization id and role. Names,
//    emails, user ids or any other provider field are dropped.
//  - A malformed provider answer fails the whole response closed; no partial list.
//  - Listing an organization is not authorization: every later request is still
//    authorized per resource (src/domain/authorization.mjs) from the live session.
import {ROLES} from '../src/domain/authorization.mjs';
import {reply,replyData,opaqueTokenOk,hasTrustedSource} from './contract-common.mjs';

const PATH='/api/v1/me/organizations';
const ROLE_SET=new Set(ROLES);
const ORGANIZATION_ID=/^[0-9a-f-]{36}$/;
const MAX_ORGANIZATIONS=100;
const hasFn=(target,name)=>!!target&&typeof target[name]==='function';
const unavailable=()=>reply(503,'IDENTITY_UNAVAILABLE');

// Returns a frozen, sorted whitelist, or null if ANYTHING is out of shape.
function sanitize(list){
  if(!Array.isArray(list)||list.length>MAX_ORGANIZATIONS)return null;
  const seen=new Set(),out=[];
  for(const item of list){
    if(!item||typeof item!=='object'||Array.isArray(item)||
       typeof item.organizationId!=='string'||!ORGANIZATION_ID.test(item.organizationId)||
       !ROLE_SET.has(item.role)||
       item.countryCode!=='VE'||            // exclusive market (ADR-001)
       seen.has(item.organizationId))return null;
    seen.add(item.organizationId);
    out.push(Object.freeze({organizationId:item.organizationId,role:item.role}));
  }
  out.sort((a,b)=>(a.organizationId<b.organizationId?-1:1));
  return Object.freeze(out);
}

export function createOrganizationsContract({identityGateway,membershipGateway,abuseGuard}={}){
  if(!hasFn(identityGateway,'resolveSession')||!hasFn(membershipGateway,'listMemberships')||
     typeof abuseGuard!=='function'){
    throw new Error('Dependencias de identidad, membresías y antiabuso obligatorias');
  }
  return async function handle({method,path,trustedSource,sessionHandle}={}){
    if(method!=='GET'||path!==PATH)return reply(404,'NOT_FOUND');
    // A misconfigured ingress adapter fails closed before anything is touched.
    if(!hasTrustedSource(trustedSource))return unavailable();
    if(!opaqueTokenOk(sessionHandle))return reply(401,'NO_SESSION');
    try{
      if(await abuseGuard({action:'organizations',trustedSource})!==true)return reply(429,'RATE_LIMITED');

      const state=await identityGateway.resolveSession({sessionHandle});
      if(!(state&&state.active===true))return reply(401,'NO_SESSION');
      if(state.emailVerified===false)return reply(403,'EMAIL_NOT_VERIFIED');
      if(state.emailVerified!==true)return reply(401,'NO_SESSION');

      const organizations=sanitize(await membershipGateway.listMemberships({sessionHandle}));
      if(!organizations)return unavailable();
      return replyData(200,'OK',{organizations});
    }catch{
      // Intentionally no SQL/provider details in public responses.
      return unavailable();
    }
  };
}
