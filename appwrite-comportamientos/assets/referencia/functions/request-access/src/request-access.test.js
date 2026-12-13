import test from "node:test";
import assert from "node:assert/strict";
import { calcularLimite, decidirPeticion, enlaceAceptar, peticionDeCorreo, tipoDeEntrada, usuarioDeLaPeticion } from "./logica.js";

const AHORA = new Date("2026-06-01T12:00:00Z");
const LIMITES = { horas: 24, maximo: 5 };
const verificado = { $id: "u1", email: "ana@ejemplo.test", name: "Ana", emailVerification: true, labels: [] };
const decidir = (entrada, user, fila = null) => decidirPeticion({ entrada, user, fila, ahora: AHORA, limites: LIMITES, labelAcceso: "aceptado" });

test("distingue de dónde viene la ejecución", () => {
  assert.equal(tipoDeEntrada(""), "directa");
  assert.equal(tipoDeEntrada("users.u1.verification.t1.update"), "verificacion");
  assert.equal(tipoDeEntrada("users.u1.sessions.s1.create"), "sesion");
  assert.equal(tipoDeEntrada("users.u1.update.labels"), "otro");
});

test("el usuario sale del nombre del evento o de la cabecera, nunca del cuerpo", () => {
  assert.equal(usuarioDeLaPeticion("users.u1.verification.t1.update", "otro"), "u1");
  assert.equal(usuarioDeLaPeticion("users.u1.sessions.s1.create"), "u1");
  assert.equal(usuarioDeLaPeticion("", "u2"), "u2");
  assert.equal(usuarioDeLaPeticion("", undefined), null);
});

test("la verificación de un usuario nuevo avisa", () => {
  const d = decidir("verificacion", verificado);
  assert.equal(d.accion, "avisar");
  assert.equal(d.datos.requestCount, 1);
  assert.equal(d.datos.status, "pending");
});

test("la sesión solo avisa la primera vez, y solo si está verificado y sin aceptar", () => {
  assert.equal(decidir("sesion", verificado).accion, "avisar");
  assert.deepEqual(decidir("sesion", verificado, { requestCount: 1 }), { accion: "ignorar", motivo: "ya-solicitado" });
  assert.deepEqual(decidir("sesion", { ...verificado, emailVerification: false }), { accion: "ignorar", motivo: "email-no-verificado" });
  assert.deepEqual(decidir("sesion", { ...verificado, labels: ["aceptado"] }), { accion: "ignorar", motivo: "ya-aceptado" });
});

test("la petición directa exige correo verificado y respeta el límite", () => {
  assert.equal(decidir("directa", { ...verificado, emailVerification: false }).status, 403);
  assert.equal(decidir("directa", { ...verificado, labels: ["aceptado"] }).accion, "aceptado");
  const reciente = { requestCount: 1, lastRequestedAt: "2026-06-01T06:00:00Z" };
  assert.deepEqual(decidir("directa", verificado, reciente), { accion: "limitada", nextAllowedAt: "2026-06-02T06:00:00.000Z" });
  const antigua = { requestCount: 1, lastRequestedAt: "2026-05-30T06:00:00Z" };
  assert.equal(decidir("directa", verificado, antigua).datos.requestCount, 2);
});

test("el máximo total limita aunque haya pasado el plazo", () => {
  assert.equal(calcularLimite({ requestCount: 5, lastRequestedAt: "2026-01-01T00:00:00Z" }, AHORA, LIMITES).limitada, true);
});

test("pide a send_email la plantilla solicitud-acceso con el enlace de aceptar", () => {
  const p = peticionDeCorreo({ user: verificado, entrada: "sesion", solicitudes: 1, topic: "admins", appUrl: "https://ejemplo.test/" });
  assert.equal(p.plantilla, "solicitud-acceso");
  assert.deepEqual(p.topics, ["admins"]);
  assert.equal(p.variables.enlace, "https://ejemplo.test/#aceptar=u1");
  assert.match(p.variables.motivo, /primera vez/);
  assert.equal(enlaceAceptar("https://x.test", "a b"), "https://x.test/#aceptar=a%20b");
});
