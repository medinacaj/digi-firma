// Backend boundary for account onboarding. NOT an HTTP server, storage engine,
// password database, email provider or session issuer. Never bundle into Pages.
// A trusted server must supply a reviewed identityGateway and abuse protection.
import {reply,normalizeEmail,passwordShapeOk,opaqueTokenOk,strictBody,hasTrustedSource} from './contract-common.mjs';

// Obvious anti-password-as-email guard, no client-side password storage.
const passwordAllowed=(value,email)=>passwordShapeOk(value)&&!value.toLowerCase().includes(email);

export function createRegistrationContract({identityGateway,termsVersion,abuseGuard}={}){
  if(!identityGateway||typeof identityGateway.registerPending!=='function'||
     typeof identityGateway.verifyEmail!=='function'||typeof abuseGuard!=='function'||
     typeof termsVersion!=='string'||!/^v[0-9]{1,6}$/.test(termsVersion)){
    throw new Error('Infraestructura de identidad, antiabuso y versión de términos obligatorias');
  }
  return async function handle({method,path,body,trustedSource}={}){
    if(method!=='POST'||!['/api/v1/auth/register','/api/v1/auth/verify-email'].includes(path))
      return reply(404,'NOT_FOUND');
    // Fail closed on a misconfigured ingress adapter: without a source supplied
    // by the trusted host, per-source abuse limits would be shared or absent.
    if(!hasTrustedSource(trustedSource))
      return reply(503,'IDENTITY_UNAVAILABLE');
    const isRegistration=path==='/api/v1/auth/register';
    let validated;
    if(isRegistration){
      const keys=['email','password','termsAccepted','termsVersion','countryCode'];
      if(!strictBody(body,keys))return reply(422,'INVALID_REGISTRATION');
      const email=normalizeEmail(body.email);
      if(!email||!passwordAllowed(body.password,email)||body.termsAccepted!==true||
         body.termsVersion!==termsVersion||body.countryCode!=='VE'){
        return reply(422,'INVALID_REGISTRATION');
      }
      validated={email,password:body.password,termsVersion,countryCode:'VE'};
    }else{
      if(!strictBody(body,['token'])||!opaqueTokenOk(body.token)){
        return reply(422,'INVALID_VERIFICATION');
      }
      validated={token:body.token};
    }
    try{
      // TrustedSource must be derived by the hosting server from validated
      // ingress information, never copied from JSON or X-Forwarded-For blindly.
      const allowed=await abuseGuard({action:isRegistration?'register':'verify-email',trustedSource});
      if(allowed!==true)return reply(429,'RATE_LIMITED');
      if(isRegistration){
        // Gateway MUST implement non-enumerating outcomes and send verification.
        // Never return account ids or email existence to the caller.
        await identityGateway.registerPending(validated);
        return reply(202,'CHECK_EMAIL');
      }
      const verified=await identityGateway.verifyEmail(validated);
      return verified===true?reply(200,'EMAIL_VERIFIED'):reply(400,'VERIFICATION_FAILED');
    }catch{
      // Intentionally no SQL/provider/token details in public responses.
      return reply(503,'IDENTITY_UNAVAILABLE');
    }
  };
}
