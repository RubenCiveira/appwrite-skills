// Function send_email: manda correos a partir de las plantillas de ../templates/.
// Ficha: references/comportamientos/correos.md.
//
// Dos formas de entrar:
//
// 1. Evento `users.*.update.labels`: cuando un usuario gana la label de acceso
//    le avisa con la plantilla `acceso-aceptado`, una sola vez por usuario (lo
//    apunta en la tabla de solicitudes, columna `acceptedNotifiedAt`).
//    Es la parte del comportamiento de aceptación; quítala si no lo usas.
// 2. Ejecución directa desde el servidor (otra Function, un script con API key):
//    cuerpo `{ "plantilla": "…", "usuarios": ["<userId>"], "topics": ["<topicId>"],
//    "variables": { … } }`. Patrón solo servidor: `execute: []` y, además, se
//    rechaza la ejecución directa que llegue con usuario de sesión. Si no,
//    cualquiera mandaría correos con el remitente del proyecto.
//
// Variables: DATABASE_ID, APP_NAME y APP_URL obligatorias; ACCESS_REQUESTS_TABLE_ID
// y LABEL_ACCESO opcionales.

import { Client, ID, Messaging, TablesDB, Users } from "node-appwrite";
import { cargarPlantilla, rellenarPlantilla } from "./plantillas.js";
import {
  decidirAvisoAceptado, ErrorDeUso, EVENTO_LABELS, idDeFila, nombreDe,
  usuarioDeEvento, validarEnvio, variablesConComunes,
} from "./logica.js";

export default async ({ req, res, log, error }) => {
  try {
    const evento = req.headers["x-appwrite-event"] || "";

    // La rama de eventos va antes que el rechazo de solo servidor.
    if (evento) {
      if (!EVENTO_LABELS.test(evento)) return res.json({ ok: false, reason: "evento-no-soportado", evento }, 400);
      const resultado = await avisarAceptado(servicios(req), usuarioDeEvento(evento));
      log(`acceso-aceptado: ${resultado.estado}${resultado.userId ? ` (${resultado.userId})` : ""}`);
      return res.json({ ok: true, ...resultado });
    }

    if (req.headers["x-appwrite-user-id"]) return res.json({ ok: false, reason: "solo-servidor" }, 403);

    const peticion = validarEnvio(cuerpoJson(req));
    const resultado = await enviar(servicios(req), peticion);
    log(`${resultado.plantilla}: enviado (${resultado.messageId})`);
    return res.json({ ok: true, ...resultado });
  } catch (err) {
    if (err instanceof ErrorDeUso) return res.json({ ok: false, reason: err.codigo, message: err.message }, err.status);
    error(err.message || String(err));
    return res.json({ ok: false, reason: "internal-error" }, 500);
  }
};

async function avisarAceptado(s, userId) {
  if (!userId) return { estado: "sin-usuario" };

  // Se relee: pueden llegar dos eventos seguidos y el segundo ya le ha quitado la label.
  const user = await s.users.get(userId);
  const fila = await leerSolicitud(s, userId);
  const decision = decidirAvisoAceptado(user, fila, labelAcceso());
  if (decision !== "avisar") return { estado: decision, userId };

  const { messageId } = await enviar(s, {
    plantilla: "acceso-aceptado",
    usuarios: [userId],
    topics: [],
    variables: { nombre: nombreDe(user) },
  });
  await apuntarAvisoAceptado(s, user, fila);
  return { estado: "avisado", userId, messageId };
}

async function enviar(s, { plantilla, usuarios, topics, variables }) {
  const comunes = { app: obligatoria("APP_NAME"), url: obligatoria("APP_URL") };
  const { asunto, cuerpo } = rellenarPlantilla(await cargarPlantilla(plantilla), variablesConComunes(variables, comunes));
  // createEmail(messageId, subject, content, topics, users, targets, cc, bcc, attachments, draft, html)
  const mensaje = await s.messaging.createEmail(ID.unique(), asunto, cuerpo, topics, usuarios, [], [], [], [], false, true);
  return { plantilla, messageId: mensaje.$id };
}

async function leerSolicitud(s, userId) {
  try {
    return await s.tables.getRow(obligatoria("DATABASE_ID"), tablaSolicitudes(), idDeFila(userId));
  } catch (err) {
    if (err.code === 404) return null;
    throw err;
  }
}

async function apuntarAvisoAceptado(s, user, fila) {
  const datos = { status: "accepted", acceptedNotifiedAt: new Date().toISOString() };
  if (fila) {
    await s.tables.updateRow(obligatoria("DATABASE_ID"), tablaSolicitudes(), fila.$id, datos);
    return;
  }
  // Aceptado sin haber pasado por la solicitud (label puesta desde la consola).
  try {
    await s.tables.createRow(obligatoria("DATABASE_ID"), tablaSolicitudes(), idDeFila(user.$id), {
      ...datos,
      userId: user.$id,
      email: user.email,
      name: user.name || "",
      requestCount: 0,
      lastReason: "accepted-notified",
    }, []);
  } catch (err) {
    // Otra ejecución (request_access) creó la fila entre la lectura y esta
    // escritura: basta con apuntar el aviso en ella.
    if (err.code !== 409) throw err;
    await s.tables.updateRow(obligatoria("DATABASE_ID"), tablaSolicitudes(), idDeFila(user.$id), datos);
  }
}

// La clave dinámica (con los scopes de la Function) llega en x-appwrite-key.
function servicios(req) {
  const endpoint = process.env.APPWRITE_FUNCTION_API_ENDPOINT || process.env.APPWRITE_ENDPOINT;
  const project = process.env.APPWRITE_FUNCTION_PROJECT_ID || process.env.APPWRITE_PROJECT_ID;
  const key = req.headers["x-appwrite-key"] || process.env.APPWRITE_FUNCTION_API_KEY || process.env.APPWRITE_API_KEY;
  if (!endpoint || !project || !key) throw new Error("Faltan variables APPWRITE endpoint/project/API key.");
  const client = new Client().setEndpoint(endpoint).setProject(project).setKey(key);
  return { users: new Users(client), tables: new TablesDB(client), messaging: new Messaging(client) };
}

function cuerpoJson(req) {
  if (req.body && typeof req.body === "object") return req.body;
  if (typeof req.body !== "string" || !req.body.trim()) return {};
  try { return JSON.parse(req.body); } catch { throw new ErrorDeUso("body", "El cuerpo no es JSON"); }
}

function obligatoria(nombre) {
  const valor = process.env[nombre];
  if (!valor) throw new Error(`Falta la variable ${nombre}`);
  return valor;
}

function tablaSolicitudes() { return process.env.ACCESS_REQUESTS_TABLE_ID || "access_requests"; }
function labelAcceso() { return process.env.LABEL_ACCESO || "aceptado"; }
