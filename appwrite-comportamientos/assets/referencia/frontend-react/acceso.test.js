import test from "node:test";
import assert from "node:assert/strict";
import { aceptarDesdeHash, estadoParaUsuario, textoDeError, urlDeVerificacion, verificacionPendiente } from "./acceso.js";

test("estadoParaUsuario recorre login → no-verificado → pendiente → dentro", () => {
  assert.equal(estadoParaUsuario(null), "login");
  assert.equal(estadoParaUsuario({ emailVerification: false, labels: [] }), "no-verificado");
  assert.equal(estadoParaUsuario({ emailVerification: true, labels: [] }), "pendiente");
  assert.equal(estadoParaUsuario({ emailVerification: true }), "pendiente");
  assert.equal(estadoParaUsuario({ emailVerification: true, labels: ["aceptado"] }), "dentro");
  assert.equal(estadoParaUsuario({ emailVerification: true, labels: ["socio"] }, { labelAcceso: "socio" }), "dentro");
});

test("lee y limpia los parámetros de la verificación, conservando el resto", () => {
  const r = verificacionPendiente("https://app.test/ruta?verify=1&userId=u1&secret=s&expire=x&otro=1#aceptar=u2");
  assert.deepEqual(r.datos, { userId: "u1", secret: "s" });
  assert.equal(r.urlLimpia, "/ruta?otro=1#aceptar=u2");
  assert.equal(verificacionPendiente("https://app.test/?verify=1").datos, null);
});

test("la URL de verificación es la página actual con verify=1", () => {
  assert.equal(urlDeVerificacion("https://app.test/ruta?x=1#h"), "https://app.test/ruta?verify=1");
});

test("#aceptar solo admite un id de usuario", () => {
  assert.equal(aceptarDesdeHash("#aceptar=abc123"), "abc123");
  assert.equal(aceptarDesdeHash("#aceptar=../x"), null);
  assert.equal(aceptarDesdeHash("#otra=1"), null);
  assert.equal(aceptarDesdeHash(""), null);
});

test("un reason desconocido no enseña el mensaje crudo", () => {
  assert.match(textoDeError("no-admin"), /aceptar usuarios/);
  assert.equal(textoDeError("Raro de Appwrite"), textoDeError("internal-error"));
});
