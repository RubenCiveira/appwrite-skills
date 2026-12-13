// Function delete_account: derecho de supresión (RGPD art. 17). Borra todo lo
// que la app guarda de quien la llama y, al final, su usuario de Appwrite.
// Ficha: references/comportamientos/borrado-cuenta.md.
//
// El usuario sale de `x-appwrite-user-id`, nunca del cuerpo, para que nadie
// pueda borrar a otro. El SDK web solo puede bloquear una cuenta
// (`account.updateStatus`), no borrarla: por eso hace falta una Function.
//
// Orden: primero las filas y después el usuario. Si algo falla a medias, el
// usuario sigue existiendo y puede reintentar; al revés quedarían filas
// huérfanas que ya nadie podría pedir que se borren.
//
// Variables: DATABASE_ID y USER_TABLE_IDS obligatorias; ACCESS_REQUESTS_TABLE_ID,
// ANONYMIZE_COLUMNS y ANONYMIZED_MARKER opcionales.

import { Client, Query, TablesDB, Users } from "node-appwrite";
import { columnasAnonimizar, idDeFila, tablasDelUsuario } from "./logica.js";

export default async ({ req, res, log, error }) => {
  if (req.headers["x-appwrite-event"]) return res.json({ ok: false, reason: "evento-no-soportado" }, 400);
  const userId = req.headers["x-appwrite-user-id"];
  if (!userId) return res.json({ ok: false, reason: "sin-sesion" }, 401);
  if (req.method !== "POST") return res.json({ ok: false, reason: "method-not-allowed" }, 405);

  try {
    const { users, tables } = servicios(req);
    const db = obligatoria("DATABASE_ID");
    const tablas = tablasDelUsuario(obligatoria("USER_TABLE_IDS"));
    const anonimizar = columnasAnonimizar(process.env.ANONYMIZE_COLUMNS);
    const marcador = process.env.ANONYMIZED_MARKER || "eliminado";

    let filas = 0;
    for (const tableId of tablas) filas += await borrarFilas(tables, db, tableId, userId);
    for (const { tabla, columna } of anonimizar) filas += await anonimizarColumna(tables, db, tabla, columna, userId, marcador);

    // La fila de solicitud de acceso, si existe el comportamiento de aceptación.
    try {
      await tables.deleteRow(db, process.env.ACCESS_REQUESTS_TABLE_ID || "access_requests", idDeFila(userId));
      filas += 1;
    } catch (err) {
      if (err.code !== 404) throw err;
    }

    await users.delete(userId);
    // Solo el id: el log de ejecuciones no debe guardar el email de quien se va.
    log(`Cuenta ${userId} borrada (${filas} filas).`);
    return res.json({ ok: true, deletedRows: filas });
  } catch (err) {
    error(err.message || String(err));
    return res.json({ ok: false, reason: "internal-error", message: "No se pudo borrar la cuenta." }, 500);
  }
};

async function borrarFilas(tables, db, tableId, userId) {
  let total = 0;
  for (;;) {
    let pagina;
    try {
      pagina = await tables.listRows(db, tableId, [Query.equal("userId", userId), Query.limit(100)]);
    } catch (err) {
      // Una tabla que aún no se ha publicado no tiene nada que borrar.
      if (err.code === 404) return total;
      throw err;
    }
    if (!pagina.rows.length) return total;
    for (const fila of pagina.rows) {
      await tables.deleteRow(db, tableId, fila.$id);
      total += 1;
    }
  }
}

async function anonimizarColumna(tables, db, tableId, columna, userId, marcador) {
  let total = 0;
  for (;;) {
    let pagina;
    try {
      pagina = await tables.listRows(db, tableId, [Query.equal(columna, userId), Query.limit(100)]);
    } catch (err) {
      if (err.code === 404) return total;
      throw err;
    }
    if (!pagina.rows.length) return total;
    for (const fila of pagina.rows) {
      await tables.updateRow(db, tableId, fila.$id, { [columna]: marcador });
      total += 1;
    }
  }
}

// La clave dinámica (con los scopes de la Function) llega en x-appwrite-key.
// Sin leer la cabecera, y sin APPWRITE_API_KEY en las variables, la Function
// no tiene clave y el borrado falla siempre.
function servicios(req) {
  const endpoint = process.env.APPWRITE_FUNCTION_API_ENDPOINT || process.env.APPWRITE_ENDPOINT;
  const project = process.env.APPWRITE_FUNCTION_PROJECT_ID || process.env.APPWRITE_PROJECT_ID;
  const key = req.headers["x-appwrite-key"] || process.env.APPWRITE_FUNCTION_API_KEY || process.env.APPWRITE_API_KEY;
  if (!endpoint || !project || !key) throw new Error("Faltan variables APPWRITE endpoint/project/API key.");
  const client = new Client().setEndpoint(endpoint).setProject(project).setKey(key);
  return { users: new Users(client), tables: new TablesDB(client) };
}

function obligatoria(nombre) {
  const valor = process.env[nombre];
  if (!valor) throw new Error(`Falta la variable ${nombre}`);
  return valor;
}
