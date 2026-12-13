// Reglas puras de delete_account: sin E/S, para probarlas con node --test.

// USER_TABLE_IDS="tabla1,tabla2": tablas con columna `userId` cuyas filas se borran.
export function tablasDelUsuario(valor) {
  return String(valor || "").split(",").map((t) => t.trim()).filter(Boolean);
}

// ANONYMIZE_COLUMNS="partidas.jugadorA,partidas.jugadorB": columnas de tablas
// compartidas donde el id de quien se va se sustituye por un marcador. Esas
// filas son también de otros usuarios: borrarlas les quitaría su historial.
export function columnasAnonimizar(valor) {
  return tablasDelUsuario(valor).map((par) => {
    const m = /^([A-Za-z0-9._-]+)\.([A-Za-z0-9_]+)$/.exec(par);
    if (!m) throw new Error(`ANONYMIZE_COLUMNS: «${par}» no es tabla.columna`);
    return { tabla: m[1], columna: m[2] };
  });
}

export function idDeFila(userId) {
  return String(userId).replace(/[^A-Za-z0-9._-]/g, "_").slice(0, 36);
}
