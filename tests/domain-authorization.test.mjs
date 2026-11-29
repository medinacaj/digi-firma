import test from "node:test";
import assert from "node:assert/strict";
import { canAccess, requireAccess, AccessDenied, isVenezuelanScope } from "../src/domain/authorization.mjs";

const admin = {id:"user_admin",tenantId:"org_ve",role:"admin",sessionVerified:true};
const member = {id:"user_member",tenantId:"org_ve",role:"member",sessionVerified:true};
const auditor = {id:"user_auditor",tenantId:"org_ve",role:"auditor",sessionVerified:true};
const resource = {tenantId:"org_ve",countryCode:"VE",legalJurisdiction:"VE",createdBy:"user_member"};
const allowed = (actor,action,target=resource)=>canAccess({actor,resource:target,action});

test("deniega todo sin actor proveniente de sesión verificada", () => {
  assert.equal(allowed(null,"document:read"),false);
  assert.equal(allowed({...admin,sessionVerified:false},"document:read"),false);
  assert.equal(allowed({...admin,role:"root"},"document:read"),false);
  assert.equal(allowed(admin,"signature:execute"),false);
  assert.throws(()=>requireAccess({actor:admin,resource,action:"signed:perform"}),AccessDenied);
});
test("no hay accesos entre organizaciones ni jurisdicciones distintas a VE", () => {
  assert.equal(isVenezuelanScope(resource),true);
  for (const country of ["CL","CO","US","ve",null]) {
    assert.equal(allowed(admin,"document:read",{...resource,countryCode:country}),false);
    assert.equal(allowed(admin,"document:manage",{...resource,legalJurisdiction:country}),false);
  }
  assert.equal(allowed({...admin,tenantId:"org_else"},"document:read"),false);
});
test("crear solicitud exige autoría del documento para miembros (alineado con la política SQL request_create)", () => {
  // member autor: sí; member de otro autor: no; admin/owner: cualquier documento de su organización.
  assert.equal(allowed(member,"request:create"),true);
  assert.equal(allowed({...member,id:"other_member"},"request:create"),false);
  assert.equal(allowed(admin,"request:create"),true);
  assert.equal(allowed({...admin,role:"owner"},"request:create"),true);
  assert.equal(allowed(auditor,"request:create"),false);
  // Nunca entre organizaciones, ni para quien no podría leer el documento sin ser gestor.
  assert.equal(allowed({...admin,tenantId:"org_else"},"request:create"),false);
  assert.equal(allowed({...member,tenantId:"org_else"},"request:create"),false);
  // Quien puede crear una solicitud sobre un documento no pierde coherencia con leerlo.
  for (const actor of [member,{...member,id:"other_member"},admin,auditor]) {
    if (allowed(actor,"request:create")) assert.equal(allowed(actor,"document:read"),true);
  }
});
test("rol auditor de solo lectura, miembros limitados a sus recursos", () => {
  assert.equal(allowed(auditor,"audit:read"),true);
  assert.equal(allowed(auditor,"document:read"),true);
  assert.equal(allowed(auditor,"document:manage"),false);
  assert.equal(allowed(auditor,"request:create"),false);
  assert.equal(allowed(member,"document:read"),true);
  assert.equal(allowed(member,"document:manage"),true);
  assert.equal(allowed({...member,id:"other_member"},"document:read"),false);
  assert.equal(allowed({...member,id:"other_member"},"request:manage"),false);
  assert.equal(allowed(admin,"document:manage"),true);
  assert.equal(allowed(admin,"tenant:manage"),true);
  assert.equal(allowed(member,"tenant:manage"),false);
});
