import test from "node:test";
import assert from "node:assert/strict";
import { readdir } from "node:fs/promises";
import { cargarPlantilla, parsearPlantilla, rellenarPlantilla } from "./plantillas.js";
import { decidirAvisoAceptado, usuarioDeEvento, validarEnvio, variablesConComunes } from "./logica.js";

const COMUNES = { app: "Mi App", url: "https://ejemplo.test" };

// Variables de ejemplo de cada plantilla: si se añade una plantilla sin sus
// variables aquí, el test de abajo falla antes de que falle en producción.
const EJEMPLOS = {
  "acceso-aceptado": { nombre: "Ana" },
  "solicitud-acceso": {
    nombre: "Ana", email: "ana@ejemplo.test", userId: "u1", motivo: "acaba de verificar su correo",
    solicitudes: "1", enlace: "https://ejemplo.test/#aceptar=u1",
  },
};

test("todas las plantillas cargan y se rellenan con sus variables de ejemplo", async () => {
  const ficheros = (await readdir(new URL("../templates/", import.meta.url))).filter((f) => f.endsWith(".html"));
  assert.ok(ficheros.length > 0);
  for (const fichero of ficheros) {
    const nombre = fichero.replace(/\.html$/, "");
    assert.ok(EJEMPLOS[nombre], `faltan variables de ejemplo para ${nombre}`);
    const r = rellenarPlantilla(await cargarPlantilla(nombre), variablesConComunes(EJEMPLOS[nombre], COMUNES));
    assert.match(r.asunto, /Mi App/);
  }
});

test("parsea asunto y cuerpo; sin cabecera o sin asunto es un error", () => {
  assert.deepEqual(parsearPlantilla("---\nasunto: Hola {{nombre}}\n---\n<p>{{nombre}}</p>\n"), { asunto: "Hola {{nombre}}", cuerpo: "<p>{{nombre}}</p>" });
  assert.throws(() => parsearPlantilla("<p>hola</p>"));
  assert.throws(() => parsearPlantilla("---\notro: x\n---\n<p></p>"));
});

test("rellena escapando el cuerpo y no el asunto; una variable que falta es un error", () => {
  const r = rellenarPlantilla({ asunto: "A {{n}}", cuerpo: "<b>{{n}}</b>" }, { n: "<Tom & 'Jo'>" });
  assert.equal(r.asunto, "A <Tom & 'Jo'>");
  assert.equal(r.cuerpo, "<b>&lt;Tom &amp; &#39;Jo&#39;&gt;</b>");
  assert.throws(() => rellenarPlantilla({ asunto: "x", cuerpo: "{{nombre}}" }, {}), { codigo: "variable" });
});

test("rechaza nombres de plantilla que podrían salir de la carpeta", async () => {
  await assert.rejects(cargarPlantilla("../package"), { status: 400 });
  await assert.rejects(cargarPlantilla("no-existe"), { status: 400 });
});

test("app y url no se pueden pisar desde la petición", () => {
  assert.deepEqual(variablesConComunes({ app: "otra", x: 1 }, COMUNES), { app: "Mi App", x: 1, url: "https://ejemplo.test" });
});

test("decide el aviso de aceptado", () => {
  const user = { $id: "u1", email: "a@b.c", labels: ["aceptado"] };
  assert.equal(decidirAvisoAceptado(user, null, "aceptado"), "avisar");
  assert.equal(decidirAvisoAceptado(user, { status: "pending" }, "aceptado"), "avisar");
  assert.equal(decidirAvisoAceptado(user, { acceptedNotifiedAt: "2026-01-01T00:00:00Z" }, "aceptado"), "ya-avisado");
  assert.equal(decidirAvisoAceptado({ ...user, labels: ["admin"] }, null, "aceptado"), "no-aceptado");
  assert.equal(decidirAvisoAceptado({ ...user, email: "" }, null, "aceptado"), "sin-email");
});

test("valida destinatarios y saca el usuario del nombre del evento", () => {
  assert.throws(() => validarEnvio({ plantilla: "x" }), { codigo: "sin-destinatarios" });
  assert.throws(() => validarEnvio({ usuarios: "u1" }), { codigo: "destinatarios" });
  assert.deepEqual(validarEnvio({ plantilla: "x", topics: ["t"] }).topics, ["t"]);
  assert.equal(usuarioDeEvento("users.u1.update.labels"), "u1");
  assert.equal(usuarioDeEvento("users.*.update.labels"), null);
});
