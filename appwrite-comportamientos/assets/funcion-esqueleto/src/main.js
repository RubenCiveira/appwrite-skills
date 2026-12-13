// Esqueleto de Function (ver references/funciones.md). Sustituye las acciones
// de ejemplo y borra lo que no uses: la rama de eventos, la de solo-servidor…

import { Client, TablesDB, Users } from "node-appwrite";
import { decidir, ErrorDeUso } from "./logica.js";

export default async ({ req, res, log, error }) => {
  try {
    const evento = req.headers["x-appwrite-event"] || "";
    const userId = req.headers["x-appwrite-user-id"]; // identidad: nunca del cuerpo

    if (evento) {
      // Rama de eventos. El cuerpo es el recurso del evento (fila, token, sesión),
      // no el usuario: el id sale del nombre del evento con usuarioDeEvento() (logica.js) y
      // el estado se relee antes de decidir. Un evento no esperado responde 400.
      return res.json({ ok: false, reason: "evento-no-soportado", evento }, 400);
    }

    if (!userId) return res.json({ ok: false, reason: "sin-sesion" }, 401);
    if (req.method !== "POST") return res.json({ ok: false, reason: "method-not-allowed" }, 405);

    const s = servicios(req);
    const quien = await s.users.get({ userId });
    const entrada = cuerpoJson(req);

    // E/S → lógica pura → E/S.
    const resultado = decidir(quien, entrada);
    log(`${entrada.accion} por ${userId}`); // ids, nunca emails ni nombres
    return res.json({ ok: true, ...resultado });
  } catch (err) {
    if (err instanceof ErrorDeUso) return res.json({ ok: false, reason: err.codigo, message: err.message }, err.status);
    error(err.message || String(err));
    return res.json({ ok: false, reason: "internal-error" }, 500);
  }
};

// La clave dinámica llega en x-appwrite-key; el entorno queda de alternativa.
function servicios(req) {
  const endpoint = process.env.APPWRITE_FUNCTION_API_ENDPOINT || process.env.APPWRITE_ENDPOINT;
  const project = process.env.APPWRITE_FUNCTION_PROJECT_ID || process.env.APPWRITE_PROJECT_ID;
  const key = req.headers["x-appwrite-key"] || process.env.APPWRITE_FUNCTION_API_KEY || process.env.APPWRITE_API_KEY;
  if (!endpoint || !project || !key) throw new Error("Faltan variables APPWRITE endpoint/project/API key.");
  const client = new Client().setEndpoint(endpoint).setProject(project).setKey(key);
  return { users: new Users(client), tables: new TablesDB(client) };
}

export function baseDatos() {
  if (!process.env.DATABASE_ID) throw new Error("Falta la variable DATABASE_ID");
  return process.env.DATABASE_ID;
}

// Fila por usuario: la misma regla en todas las Functions que toquen la tabla.
export function idDeFila(userId) {
  return String(userId).replace(/[^A-Za-z0-9._-]/g, "_").slice(0, 36);
}

function cuerpoJson(req) {
  if (req.body && typeof req.body === "object") return req.body;
  if (typeof req.body !== "string" || !req.body.trim()) return {};
  try { return JSON.parse(req.body); } catch { throw new ErrorDeUso("body", "El cuerpo no es JSON"); }
}
