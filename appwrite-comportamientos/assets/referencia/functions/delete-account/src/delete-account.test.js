import test from "node:test";
import assert from "node:assert/strict";
import { columnasAnonimizar, idDeFila, tablasDelUsuario } from "./logica.js";

test("lee la lista de tablas del usuario", () => {
  assert.deepEqual(tablasDelUsuario(" listas, ajustes ,,"), ["listas", "ajustes"]);
  assert.deepEqual(tablasDelUsuario(undefined), []);
});

test("lee las columnas a anonimizar y rechaza las mal escritas", () => {
  assert.deepEqual(columnasAnonimizar("partidas.jugadorA,partidas.jugadorB"), [
    { tabla: "partidas", columna: "jugadorA" },
    { tabla: "partidas", columna: "jugadorB" },
  ]);
  assert.deepEqual(columnasAnonimizar(""), []);
  assert.throws(() => columnasAnonimizar("partidas"), /tabla\.columna/);
});

test("el id de fila es el mismo que usan las demás Functions", () => {
  assert.equal(idDeFila("abc"), "abc");
  assert.equal(idDeFila("a@b"), "a_b");
  assert.equal(idDeFila("x".repeat(40)).length, 36);
});
