// Reglas puras de send_email: sin E/S, para probarlas con node --test.

export class ErrorDeUso extends Error {
  constructor(codigo, mensaje, status = 400) {
    super(mensaje);
    this.codigo = codigo;
    this.status = status;
  }
}

// `users.<id>.…` → `<id>`; null si el evento no es de un usuario concreto.
// El cuerpo de un evento es su recurso, que no siempre es el usuario.
export function usuarioDeEvento(evento) {
  const id = /^users\.([^.]+)\./.exec(evento || "")?.[1];
  return id && id !== "*" ? id : null;
}

export const EVENTO_LABELS = /^users\.[^.]+\.update\.labels$/;

// Qué hacer con un usuario cuyas labels han cambiado. El evento salta con
// cualquier cambio de labels (hacer a alguien admin, por ejemplo): la fila de
// solicitud dice si ya se le avisó.
export function decidirAvisoAceptado(user, fila, labelAcceso) {
  const labels = Array.isArray(user?.labels) ? user.labels : [];
  if (!labels.includes(labelAcceso)) return "no-aceptado";
  if (fila?.acceptedNotifiedAt) return "ya-avisado";
  if (!user.email) return "sin-email";
  return "avisar";
}

// Valida la petición de una ejecución directa.
export function validarEnvio(cuerpo) {
  const usuarios = listaDeIds(cuerpo?.usuarios, "usuarios");
  const topics = listaDeIds(cuerpo?.topics, "topics");
  if (!usuarios.length && !topics.length) throw new ErrorDeUso("sin-destinatarios", "Indica usuarios o topics");
  const variables = cuerpo?.variables && typeof cuerpo.variables === "object" ? cuerpo.variables : {};
  return { plantilla: cuerpo?.plantilla, usuarios, topics, variables };
}

// `app` y `url` se inyectan siempre; lo que mande quien llama no los pisa.
export function variablesConComunes(variables, { app, url }) {
  return { ...variables, app, url };
}

export function nombreDe(user) {
  return (user?.name || "").trim() || String(user?.email || "").split("@")[0];
}

// Fila por usuario: la misma regla en todas las Functions que toquen la tabla.
export function idDeFila(userId) {
  return String(userId).replace(/[^A-Za-z0-9._-]/g, "_").slice(0, 36);
}

function listaDeIds(valor, campo) {
  if (valor === undefined || valor === null) return [];
  if (!Array.isArray(valor) || valor.some((v) => typeof v !== "string" || !v)) {
    throw new ErrorDeUso("destinatarios", `${campo} tiene que ser una lista de IDs`);
  }
  return valor;
}
