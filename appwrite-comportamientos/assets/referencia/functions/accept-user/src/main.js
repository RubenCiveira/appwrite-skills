// Function accept_user: un administrador acepta a un usuario pendiente desde el
// enlace del correo `solicitud-acceso` (página `#aceptar=<userId>` del frontend).
// Ficha: references/comportamientos/aceptacion.md.
//
// Quien llama sale de `x-appwrite-user-id`, nunca del cuerpo. Dos barreras:
//   1. `execute: ["label:<admin>"]` en la configuración: Appwrite ni arranca la
//      Function para quien no tenga la label.
//   2. Aquí se relee el usuario que llama y se exige la label, por si alguien
//      amplía `execute` sin pensarlo.
//
// Cuerpo: `{ "accion": "ver" | "aceptar", "userId": "<id>" }`.
//   - ver: datos del usuario y de su solicitud (el SDK web no puede leer a otros
//     usuarios).
//   - aceptar: añade la label de acceso y pone su fila en `accepted`. No avisa
//     al usuario: lo hace send_email con el evento de labels.
//
// Solo POST, y aceptar exige pulsar en la página: abrir el enlace no acepta a
// nadie (los antivirus y los clientes de correo abren los enlaces solos).
//
// Variables: DATABASE_ID obligatoria; ACCESS_REQUESTS_TABLE_ID, LABEL_ACCESO y
// LABEL_ADMIN opcionales.

import { Client, TablesDB, Users } from "node-appwrite";
import { ErrorDeUso, idDeFila, labelsCon, resumen, tieneLabel, validarCuerpo } from "./logica.js";

export default async ({ req, res, log, error }) => {
  try {
    if (req.headers["x-appwrite-event"]) return res.json({ ok: false, reason: "evento-no-soportado" }, 400);
    const quienId = req.headers["x-appwrite-user-id"];
    if (!quienId) return res.json({ ok: false, reason: "sin-sesion" }, 401);
    if (req.method !== "POST") return res.json({ ok: false, reason: "method-not-allowed" }, 405);

    const s = servicios(req);
    const quien = await leerUsuario(s, quienId);
    if (!tieneLabel(quien, labelAdmin())) return res.json({ ok: false, reason: "no-admin" }, 403);

    const { accion, userId } = validarCuerpo(cuerpoJson(req));
    const user = await leerUsuario(s, userId);
    if (!user) return res.json({ ok: false, reason: "usuario-no-existe" }, 404);

    if (accion === "aceptar") {
      const labels = labelsCon(user.labels, labelAcceso());
      if (labels) {
        await s.users.updateLabels({ userId, labels });
        log(`${userId} aceptado por ${quienId}`);
      }
      await marcarSolicitudAceptada(s, userId);
      const actualizado = { ...user, labels: labels || user.labels };
      return res.json({ ok: true, usuario: resumen(actualizado, await leerFila(s, userId), labelAcceso()), yaEstaba: !labels });
    }

    return res.json({ ok: true, usuario: resumen(user, await leerFila(s, userId), labelAcceso()) });
  } catch (err) {
    if (err instanceof ErrorDeUso) return res.json({ ok: false, reason: err.codigo, message: err.message }, err.status);
    error(err.message || String(err));
    return res.json({ ok: false, reason: "internal-error" }, 500);
  }
};

async function leerUsuario(s, userId) {
  try {
    return await s.users.get({ userId });
  } catch (err) {
    if (err.code === 404) return null;
    throw err;
  }
}

async function leerFila(s, userId) {
  try {
    return await s.tables.getRow({ databaseId: baseDatos(), tableId: tabla(), rowId: idDeFila(userId) });
  } catch (err) {
    if (err.code === 404) return null;
    throw err;
  }
}

// Solo si hay fila: un usuario sin solicitud no la tiene, y crearla aquí
// inventaría una solicitud que nunca existió.
async function marcarSolicitudAceptada(s, userId) {
  try {
    await s.tables.updateRow({ databaseId: baseDatos(), tableId: tabla(), rowId: idDeFila(userId), data: { status: "accepted" } });
  } catch (err) {
    if (err.code !== 404) throw err;
  }
}

// La clave dinámica (con los scopes de la Function) llega en x-appwrite-key.
function servicios(req) {
  const endpoint = process.env.APPWRITE_FUNCTION_API_ENDPOINT || process.env.APPWRITE_ENDPOINT;
  const project = process.env.APPWRITE_FUNCTION_PROJECT_ID || process.env.APPWRITE_PROJECT_ID;
  const key = req.headers["x-appwrite-key"] || process.env.APPWRITE_FUNCTION_API_KEY || process.env.APPWRITE_API_KEY;
  if (!endpoint || !project || !key) throw new Error("Faltan variables APPWRITE endpoint/project/API key.");
  const client = new Client().setEndpoint(endpoint).setProject(project).setKey(key);
  return { users: new Users(client), tables: new TablesDB(client) };
}

function cuerpoJson(req) {
  if (req.body && typeof req.body === "object") return req.body;
  if (typeof req.body !== "string" || !req.body.trim()) return {};
  try { return JSON.parse(req.body); } catch { throw new ErrorDeUso("body", "El cuerpo no es JSON"); }
}

function baseDatos() {
  if (!process.env.DATABASE_ID) throw new Error("Falta la variable DATABASE_ID");
  return process.env.DATABASE_ID;
}
function tabla() { return process.env.ACCESS_REQUESTS_TABLE_ID || "access_requests"; }
function labelAcceso() { return process.env.LABEL_ACCESO || "aceptado"; }
function labelAdmin() { return process.env.LABEL_ADMIN || "admin"; }
