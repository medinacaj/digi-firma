// Backend boundary for sign-in, session status, sign-out and password recovery.
// NOT an HTTP server, cookie/JWT issuer, password store, email provider or MFA
// engine. Never bundle into Pages. A trusted server must supply a reviewed
// identityGateway and abuse protection, and must derive `trustedSource` and
// `sessionHandle` from validated ingress (e.g. an HttpOnly cookie), never from
// JSON fields or unvalidated proxy headers.
import {reply,normalizeEmail,passwordShapeOk,opaqueTokenOk,strictBody,hasTrustedSource} from './contract-common.mjs';

const GATEWAY_METHODS=['authenticate','resolveSession','revokeSession','requestRecovery','confirmRecovery'];
const ROUTES=new Map([
  ['POST /api/v1/auth/login','login'],
  ['GET /api/v1/auth/session','session'],
  ['POST /api/v1/auth/logout','logout'],
  ['POST /api/v1/auth/recovery','recovery'],
  ['POST /api/v1/auth/recovery/confirm','recovery-confirm']
]);
const unavailable=()=>reply(503,'IDENTITY_UNAVAILABLE');

export function createSessionContract({identityGateway,abuseGuard}={}){
  if(!identityGateway||GATEWAY_METHODS.some(name=>typeof identityGateway[name]!=='function')||
     typeof abuseGuard!=='function'){
    throw new Error('Infraestructura de identidad y antiabuso obligatorias');
  }
  return async function handle({method,path,body,trustedSource,sessionHandle}={}){
    const action=typeof method==='string'&&typeof path==='string'?ROUTES.get(method+' '+path):undefined;
    if(!action)return reply(404,'NOT_FOUND');
    // A missing trusted source means a misconfigured adapter: per-source abuse
    // limits would be shared or absent, so nothing else is touched.
    if(!hasTrustedSource(trustedSource))return unavailable();

    // 1. Validate shape. Invalid input never reaches antiabuse or the provider.
    let input;
    switch(action){
      case 'login':{
        const email=strictBody(body,['email','password'])?normalizeEmail(body.email):null;
        // Sign-in accepts any stored length; the policy minimum applies at sign-up/reset.
        if(!email||!passwordShapeOk(body.password,{min:1}))return reply(422,'INVALID_LOGIN');
        input={email,password:body.password};
        break;
      }
      case 'recovery':{
        const email=strictBody(body,['email'])?normalizeEmail(body.email):null;
        if(!email)return reply(422,'INVALID_RECOVERY');
        input={email};
        break;
      }
      case 'recovery-confirm':
        if(!strictBody(body,['token','newPassword'])||!opaqueTokenOk(body.token)||
           !passwordShapeOk(body.newPassword)){
          return reply(422,'INVALID_RECOVERY');
        }
        input={token:body.token,newPassword:body.newPassword};
        break;
      case 'session':
        if(!opaqueTokenOk(sessionHandle))return reply(401,'NO_SESSION');
        input={sessionHandle};
        break;
      default: // logout: a handle that cannot be valid has nothing to revoke.
        if(!opaqueTokenOk(sessionHandle))return reply(200,'LOGGED_OUT');
        input={sessionHandle};
    }

    try{
      const allowed=await abuseGuard({action,trustedSource});
      if(allowed!==true)return reply(429,'RATE_LIMITED');

      switch(action){
        case 'login':{
          // Provider contract: `unverified_email` only after the credentials
          // were correct; `denied` for wrong password AND unknown account alike.
          const result=await identityGateway.authenticate(input);
          const outcome=result&&typeof result==='object'?result.outcome:undefined;
          if(outcome==='authenticated'){
            if(!opaqueTokenOk(result.sessionHandle))return unavailable();
            // Delivered out of band to the trusted adapter (cookie); not in body.
            return reply(200,'AUTHENTICATED',{sessionHandle:result.sessionHandle});
          }
          if(outcome==='unverified_email')return reply(403,'EMAIL_NOT_VERIFIED');
          // MFA has no continuation route yet: treated as a denial, never a session.
          if(outcome==='denied'||outcome==='mfa_required')return reply(401,'INVALID_CREDENTIALS');
          return unavailable();
        }
        case 'session':{
          const state=await identityGateway.resolveSession(input);
          if(state&&state.active===true&&state.emailVerified===true)return reply(200,'SESSION_ACTIVE');
          if(state&&state.active===true&&state.emailVerified===false)return reply(403,'EMAIL_NOT_VERIFIED');
          return reply(401,'NO_SESSION');
        }
        case 'logout':
          // Never claim a sign-out that the provider did not confirm.
          return (await identityGateway.revokeSession(input))===true?reply(200,'LOGGED_OUT'):unavailable();
        case 'recovery':
          // Same answer whether or not the account exists. The provider decides
          // silently whether to send anything.
          await identityGateway.requestRecovery(input);
          return reply(202,'CHECK_EMAIL');
        default: // recovery-confirm. The provider must also revoke prior sessions.
          return (await identityGateway.confirmRecovery(input))===true?reply(200,'PASSWORD_RESET'):reply(400,'RECOVERY_FAILED');
      }
    }catch{
      // Intentionally no SQL/provider/token details in public responses.
      return unavailable();
    }
  };
}
