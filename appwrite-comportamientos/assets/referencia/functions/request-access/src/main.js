// Function request_access: pide acceso para un usuario verificado y avisa a los
// administradores por correo. Ficha: references/comportamientos/aceptacion.md.
//
// Entradas (ver tipoDeEntrada en logica.js): eventos de verificación y de
// sesión, y ejecución directa desde la pantalla de espera (`execute: ["users"]`).
// Escribe la fila del usuario en la tabla de solicitudes y, si no está limitada,
// pide a send_email la plantilla `solicitud-acceso` para el topic de
// administradores. Esta Function no sabe quiénes son: el topic sí.
//
// Variables: DATABASE_ID, APP_URL y ADMIN_TOPIC_ID obligatorias;
// ACCESS_REQUESTS_TABLE_ID, LABEL_ACCESO, SEND_EMAIL_FUNCTION_ID,
// REVIEW_COOLDOWN_HOURS y REVIEW_MAX_REQUESTS opcionales.

import { Client, Functions, TablesDB, Users } from "node-appwrite";
import { decidirPeticion, idDeFila, peticionDeCorreo, tipoDeEntrada, usuarioDeLaPeticion } from "./logica.js";

export default async ({ req, res, log, error }) => {
  try {
    const evento = req.headers["x-appwrite-event"] || "";
    const entrada = tipoDeEntrada(evento);
    if (entrada === "otro") return res.json({ ok: false, reason: "evento-no-soportado", evento }, 400);

    const userId = usuarioDeLaPeticion(evento, req.headers["x-appwrite-user-id"]);
    if (!userId) return res.json({ ok: false, reason: "sin-sesion" }, 401);

    const s = servicios(req);
    const user = await leerUsuario(s, userId);
    if (!user) return res.json({ ok: false, reason: "usuario-no-existe" }, 404);

    const decidir = (fila) => decidirPeticion({
      entrada, user, fila, ahora: new Date(),
      limites: { horas: Number(process.env.REVIEW_COOLDOWN_HOURS || 24), maximo: Number(process.env.REVIEW_MAX_REQUESTS || 5) },
      labelAcceso: process.env.LABEL_ACCESO || "aceptado",
    });

    let fila = await leerFila(s, userId);
    let decision = decidir(fila);
    if (decision.accion === "avisar") {
      try {
        await guardarFila(s, userId, fila, decision.datos);
      } catch (err) {
        // Carrera: el evento de sesión y el botón de la pantalla de espera
        // llegan a la vez, los dos leen «sin fila» y los dos la crean con el
        // mismo rowId. La segunda recibe 409. No es un error: la otra ya avisó.
        // Se relee la fila y se decide otra vez (sesión → ya-solicitado,
        // directa → limitada).
        if (err.code !== 409) throw err;
        fila = await leerFila(s, userId);
        decision = decidir(fila);
        if (decision.accion === "avisar") throw err;
      }
    }

    switch (decision.accion) {
      case "ignorar": return res.json({ ok: true, skipped: decision.motivo });
      case "rechazar": return res.json({ ok: false, reason: decision.reason }, decision.status);
      case "aceptado": return res.json({ ok: true, status: "accepted" });
      case "limitada": return res.json({ ok: true, status: "pending", rateLimited: true, nextAllowedAt: decision.nextAllowedAt });
    }

    await pedirCorreo(s, peticionDeCorreo({
      user, entrada, solicitudes: decision.datos.requestCount,
      topic: obligatoria("ADMIN_TOPIC_ID"), appUrl: obligatoria("APP_URL"),
    }));
    log(`Solicitud de acceso de ${userId} (${entrada})`);
    return res.json({ ok: true, status: "pending", notified: true });
  } catch (err) {
    error(err.message || String(err));
    return res.json({ ok: false, reason: "internal-error" }, 500);
  }
};

async function leerUsuario(s, userId) {
  try {
    return await s.users.get(userId);
  } catch (err) {
    if (err.code === 404) return null;
    throw err;
  }
}

async function leerFila(s, userId) {
  try {
    return await s.tables.getRow(obligatoria("DATABASE_ID"), tabla(), idDeFila(userId));
  } catch (err) {
    if (err.code === 404) return null;
    throw err;
  }
}

async function guardarFila(s, userId, fila, datos) {
  if (fila) await s.tables.updateRow(obligatoria("DATABASE_ID"), tabla(), fila.$id, datos);
  else await s.tables.createRow(obligatoria("DATABASE_ID"), tabla(), idDeFila(userId), datos, []);
}

// Síncrona: si send_email falla, esta ejecución falla también y se ve en su log.
async function pedirCorreo(s, peticion) {
  const ejecucion = await s.functions.createExecution({
    functionId: process.env.SEND_EMAIL_FUNCTION_ID || "send_email",
    async: false,
    body: JSON.stringify(peticion),
  });
  let cuerpo = {};
  try { cuerpo = JSON.parse(ejecucion.responseBody || "{}"); } catch { /* respuesta no JSON */ }
  if (ejecucion.status !== "completed" || ejecucion.responseStatusCode >= 400 || cuerpo.ok === false) {
    throw new Error(`send_email no envió la solicitud: ${cuerpo.reason || ejecucion.status} (${ejecucion.responseStatusCode})`);
  }
}

// La clave dinámica (con los scopes de la Function, incluido execution.write
// para lanzar send_email) llega en x-appwrite-key.
function servicios(req) {
  const endpoint = process.env.APPWRITE_FUNCTION_API_ENDPOINT || process.env.APPWRITE_ENDPOINT;
  const project = process.env.APPWRITE_FUNCTION_PROJECT_ID || process.env.APPWRITE_PROJECT_ID;
  const key = req.headers["x-appwrite-key"] || process.env.APPWRITE_FUNCTION_API_KEY || process.env.APPWRITE_API_KEY;
  if (!endpoint || !project || !key) throw new Error("Faltan variables APPWRITE endpoint/project/API key.");
  const client = new Client().setEndpoint(endpoint).setProject(project).setKey(key);
  return { users: new Users(client), tables: new TablesDB(client), functions: new Functions(client) };
}

function obligatoria(nombre) {
  const valor = process.env[nombre];
  if (!valor) throw new Error(`Falta la variable ${nombre}`);
  return valor;
}

function tabla() { return process.env.ACCESS_REQUESTS_TABLE_ID || "access_requests"; }
