// Reglas puras: reciben datos, devuelven decisiones o lanzan ErrorDeUso. Sin E/S.

export class ErrorDeUso extends Error {
  constructor(codigo, mensaje, status = 400) {
    super(mensaje);
    this.codigo = codigo;
    this.status = status;
  }
}

const ACCIONES = new Set(["ejemplo"]);

export function decidir(quien, entrada) {
  if (!ACCIONES.has(entrada?.accion)) throw new ErrorDeUso("accion", `Acción no válida: ${entrada?.accion}`);
  if (!tieneLabel(quien, process.env.LABEL_ACCESO || "aceptado")) throw new ErrorDeUso("prohibido", "Sin acceso.", 403);
  return { accion: entrada.accion };
}

export function tieneLabel(user, label) {
  return Array.isArray(user?.labels) && user.labels.includes(label);
}

// `users.<id>.…` → `<id>`; null si el evento no es de un usuario concreto.
export function usuarioDeEvento(evento) {
  const id = /^users\.([^.]+)\./.exec(evento || "")?.[1];
  return id && id !== "*" ? id : null;
}
