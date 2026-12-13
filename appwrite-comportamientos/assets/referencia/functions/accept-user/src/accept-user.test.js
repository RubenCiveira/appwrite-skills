import test from "node:test";
import assert from "node:assert/strict";
import { labelsCon, resumen, tieneLabel, validarCuerpo } from "./logica.js";

test("solo es admin quien lleva la label", () => {
  assert.ok(tieneLabel({ labels: ["aceptado", "admin"] }, "admin"));
  assert.ok(!tieneLabel({ labels: ["aceptado"] }, "admin"));
  assert.ok(!tieneLabel({}, "admin"));
  assert.ok(!tieneLabel(null, "admin"));
});

test("añade la label conservando las demás, o null si ya la tenía", () => {
  assert.deepEqual(labelsCon(["master"], "aceptado"), ["master", "aceptado"]);
  assert.deepEqual(labelsCon(undefined, "aceptado"), ["aceptado"]);
  assert.equal(labelsCon(["aceptado", "admin"], "aceptado"), null);
});

test("valida el cuerpo", () => {
  assert.deepEqual(validarCuerpo({ userId: "abc123" }), { accion: "ver", userId: "abc123" });
  assert.deepEqual(validarCuerpo({ accion: "aceptar", userId: "abc123" }), { accion: "aceptar", userId: "abc123" });
  assert.throws(() => validarCuerpo({ accion: "borrar", userId: "abc" }), { codigo: "accion", status: 400 });
  assert.throws(() => validarCuerpo({ userId: "" }), { codigo: "userId" });
  assert.throws(() => validarCuerpo({ userId: "../x" }), { codigo: "userId" });
  assert.throws(() => validarCuerpo({}), { codigo: "userId" });
});

test("el resumen enseña la solicitud si la hay", () => {
  const user = { $id: "u1", name: "Ana", email: "a@b.c", emailVerification: true, labels: [], registration: "2026-01-01" };
  assert.equal(resumen(user, null, "aceptado").solicitud, null);
  const r = resumen(user, { status: "pending", requestCount: 2, lastReason: "sesion" }, "aceptado");
  assert.equal(r.solicitud.solicitudes, 2);
  assert.equal(r.aceptado, false);
});
