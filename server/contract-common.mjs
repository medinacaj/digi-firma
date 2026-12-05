// Shared primitives for the injected, fail-closed backend contracts.
// Pure functions only: no I/O, no network, no storage. Never bundle into Pages.

const REPLY_HEADERS=Object.freeze({
  'content-type':'application/json; charset=utf-8',
  'cache-control':'no-store',
  'x-content-type-options':'nosniff'
});

// Every public reply carries only a stable machine code; never provider text.
// `hidden` attaches values for the trusted adapter only (e.g. a session handle)
// as NON-enumerable properties, so JSON.stringify(reply) or a spread can never
// leak them into a response body or log line by accident.
export function reply(status,code,hidden={}){
  const res={status,headers:REPLY_HEADERS,body:Object.freeze({code})};
  for(const [key,value] of Object.entries(hidden)){
    Object.defineProperty(res,key,{value,enumerable:false});
  }
  return Object.freeze(res);
}

// Reply that carries validated data next to the code. Callers must pass only
// whitelisted, already-sanitized values (never raw provider objects).
export const replyData=(status,code,data)=>Object.freeze({
  status,
  headers:REPLY_HEADERS,
  body:Object.freeze({code,...data})
});

const emailPattern=/^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9](?:[a-z0-9.-]{0,251}[a-z0-9])?\.[a-z]{2,63}$/;
export function normalizeEmail(raw){
  if(typeof raw!=='string'||raw.length>254||!raw.trim())return null;
  const email=raw.trim().toLowerCase();
  if(email.length>254||email.includes('..')||!emailPattern.test(email)||/[\x00-\x20\x7f-￿]/.test(email))return null;
  return email;
}

// Shape check only. `min` lets sign-in accept any stored length while sign-up
// and password reset enforce the policy minimum.
export function passwordShapeOk(value,{min=12}={}){
  return typeof value==='string'&&value.length>=min&&value.length<=1024&&!/[\x00-\x1f\x7f]/.test(value);
}

// Opaque verification/recovery tokens and session handles.
export function opaqueTokenOk(value){
  return typeof value==='string'&&value.length>=24&&value.length<=2048&&!/[^A-Za-z0-9_\-.]/.test(value);
}

export const strictBody=(body,fields)=>{
  if(!body||typeof body!=='object'||Array.isArray(body))return false;
  const actual=Object.keys(body).sort(),expected=[...fields].sort();
  return actual.length===expected.length&&actual.every((key,i)=>key===expected[i]);
};

// The hosting server must derive this from validated ingress information.
export const hasTrustedSource=value=>typeof value==='string'&&value.length>0;
