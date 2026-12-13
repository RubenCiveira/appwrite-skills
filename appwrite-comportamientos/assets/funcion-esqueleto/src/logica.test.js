import test from "node:test";
import assert from "node:assert/strict";
import { decidir, tieneLabel, usuarioDeEvento } from "./logica.js";

test("acepta una acción conocida de un usuario con acceso", () => {
  assert.deepEqual(decidir({ labels: ["aceptado"] }, { accion: "ejemplo" }), { accion: "ejemplo" });
});

test("rechaza acciones desconocidas y usuarios sin acceso", () => {
  assert.throws(() => decidir({ labels: ["aceptado"] }, { accion: "otra" }), { codigo: "accion", status: 400 });
  assert.throws(() => decidir({ labels: [] }, { accion: "ejemplo" }), { codigo: "prohibido", status: 403 });
});

test("tieneLabel tolera usuarios sin labels", () => {
  assert.equal(tieneLabel(null, "x"), false);
});

test("usuarioDeEvento saca el id del nombre del evento, no del cuerpo", () => {
  assert.equal(usuarioDeEvento("users.u1.sessions.s1.create"), "u1");
  assert.equal(usuarioDeEvento("users.u1.verification.t1.update"), "u1");
  assert.equal(usuarioDeEvento("databases.db.tables.t.rows.r.create"), null);
  assert.equal(usuarioDeEvento(""), null);
});
