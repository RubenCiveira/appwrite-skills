// Reglas puras de accept_user: sin E/S, para probarlas con node --test.

export class ErrorDeUso extends Error {
  constructor(codigo, mensaje, status = 400) {
    super(mensaje);
    this.codigo = codigo;
    this.status = status;
  }
}

const ACCIONES = new Set(["ver", "aceptar"]);

export function tieneLabel(user, label) {
  return Array.isArray(user?.labels) && user.labels.includes(label);
}

// Las labels nuevas, o null si ya la tenía. updateLabels sustituye la lista
// entera: hay que conservar las que ya tuviera.
export function labelsCon(labels, label) {
  const actuales = Array.isArray(labels) ? labels : [];
  if (actuales.includes(label)) return null;
  return [...actuales, label];
}

export function validarCuerpo(cuerpo) {
  const accion = cuerpo?.accion || "ver";
  if (!ACCIONES.has(accion)) throw new ErrorDeUso("accion", `Acción no válida: ${accion}`);
  const userId = cuerpo?.userId;
  if (typeof userId !== "string" || !/^[A-Za-z0-9._-]{1,36}$/.test(userId)) throw new ErrorDeUso("userId", "userId no válido");
  return { accion, userId };
}

// Lo que ve el administrador en la página antes de pulsar «Aceptar».
export function resumen(user, fila, labelAcceso) {
  return {
    userId: user.$id,
    nombre: user.name || "",
    email: user.email || "",
    emailVerificado: Boolean(user.emailVerification),
    aceptado: tieneLabel(user, labelAcceso),
    alta: user.registration || user.$createdAt || null,
    solicitud: fila ? {
      estado: fila.status,
      solicitudes: fila.requestCount ?? 0,
      ultima: fila.lastRequestedAt || null,
      motivo: fila.lastReason || "",
    } : null,
  };
}

export function idDeFila(userId) {
  return String(userId).replace(/[^A-Za-z0-9._-]/g, "_").slice(0, 36);
}
