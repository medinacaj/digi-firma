// Backend boundary for inviting signers to a prepared request and for redeeming
// an invitation. NOT an HTTP server, mailer, token store or session issuer. Never
// bundle into Pages. A trusted server must supply reviewed gateways, antiabuse
// protection, and derive `trustedSource` / `sessionHandle` from validated ingress.
//
// Principles (docs/REGISTRO_USUARIOS.md, "Registro de firmantes invitados"):
//  - An invitation never grants access by itself: redeeming requires an active,
//    email-verified session, and the provider must check that the session's
//    verified address is the invited one.
//  - Tokens are generated, stored (hashed), expired and consumed by the provider;
//    the contract never sees, returns or logs a token it created.
//  - Unknown, expired, used and wrong-address invitations are indistinguishable.
//  - Redeeming grants nothing beyond the invited request; it is not membership.
import {canAccess} from '../src/domain/authorization.mjs';
import {reply,normalizeEmail,opaqueTokenOk,strictBody,hasTrustedSource} from './contract-common.mjs';

const CREATE_PATH=/^\/api\/v1\/organizations\/([0-9a-f-]{36})\/requests\/([0-9a-f-]{36})\/invitations$/;
const REDEEM_PATH='/api/v1/invitations/redeem';
const INVITABLE_STATUS=new Set(['draft','configured']);
const hasFn=(target,name)=>!!target&&typeof target[name]==='function';
const unavailable=()=>reply(503,'IDENTITY_UNAVAILABLE');
const notFound=()=>reply(404,'NOT_FOUND');
const noSession=()=>reply(401,'NO_SESSION');

export function createInvitationContract({identityGateway,invitationGateway,repository,resolveActor,abuseGuard}={}){
  if(!hasFn(identityGateway,'resolveSession')||!hasFn(invitationGateway,'createInvitation')||
     !hasFn(invitationGateway,'redeemInvitation')||!hasFn(repository,'getRequest')||
     typeof resolveActor!=='function'||typeof abuseGuard!=='function'){
    throw new Error('Dependencias de identidad, invitaciones, persistencia y antiabuso obligatorias');
  }

  async function create({organizationId,requestId,body,trustedSource,sessionHandle}){
    if(!opaqueTokenOk(sessionHandle))return noSession();
    if(!strictBody(body,['inviteeEmail']))return reply(422,'INVALID_INVITATION');
    const inviteeEmail=normalizeEmail(body.inviteeEmail);
    if(!inviteeEmail)return reply(422,'INVALID_INVITATION');

    try{
      if(await abuseGuard({action:'invite-create',trustedSource})!==true)return reply(429,'RATE_LIMITED');

      // The actor is derived ONLY from the verified session, never from the request.
      let actor;
      try{actor=await resolveActor({sessionHandle});}catch{return noSession();}
      if(!actor||typeof actor!=='object'||actor.sessionVerified!==true)return noSession();
      // Other organizations look exactly like nonexistent ones.
      if(actor.tenantId!==organizationId)return notFound();

      // Invitations send email: throttle per inviter, not only per source.
      if(await abuseGuard({action:'invite-create',trustedSource,subject:actor.id})!==true)return reply(429,'RATE_LIMITED');

      const request=await repository.getRequest({organizationId,requestId});
      const manageable=!!request&&typeof request==='object'&&request.id===requestId&&
        INVITABLE_STATUS.has(request.status)&&
        canAccess({actor,resource:request,action:'request:manage'});
      if(!manageable)return notFound();

      // Silent on whether the invitee already has an account; the provider creates
      // the single-use token and sends the message.
      await invitationGateway.createInvitation({
        organizationId:actor.tenantId,requestId:request.id,invitedBy:actor.id,inviteeEmail
      });
      return reply(202,'INVITATION_SENT');
    }catch{
      return unavailable();
    }
  }

  async function redeem({body,trustedSource,sessionHandle}){
    if(!opaqueTokenOk(sessionHandle))return noSession();
    if(!strictBody(body,['token'])||!opaqueTokenOk(body.token))return reply(422,'INVALID_INVITATION');

    try{
      if(await abuseGuard({action:'invite-redeem',trustedSource})!==true)return reply(429,'RATE_LIMITED');

      // No active, email-verified session: the invitation is never even looked at.
      const state=await identityGateway.resolveSession({sessionHandle});
      if(!(state&&state.active===true))return noSession();
      if(state.emailVerified===false)return reply(403,'EMAIL_NOT_VERIFIED');
      if(state.emailVerified!==true)return noSession();

      // Provider contract: true only if the token exists, is unexpired and unused,
      // AND the session's verified address equals the invited one. A wrong-address
      // attempt must not consume the token. Grants access to that request only.
      const accepted=await invitationGateway.redeemInvitation({token:body.token,sessionHandle});
      return accepted===true?reply(200,'INVITATION_ACCEPTED'):reply(400,'INVALID_INVITATION');
    }catch{
      return unavailable();
    }
  }

  return async function handle({method,path,body,trustedSource,sessionHandle}={}){
    if(method!=='POST'||typeof path!=='string')return notFound();
    const match=CREATE_PATH.exec(path);
    if(!match&&path!==REDEEM_PATH)return notFound();
    // A misconfigured ingress adapter fails closed before anything is touched.
    if(!hasTrustedSource(trustedSource))return unavailable();
    return match
      ?create({organizationId:match[1],requestId:match[2],body,trustedSource,sessionHandle})
      :redeem({body,trustedSource,sessionHandle});
  };
}
