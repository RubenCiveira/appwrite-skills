// Reglas puras de request_access: sin E/S, para probarlas con node --test.

// Tres formas de entrar:
// - evento `users.<id>.verification.<token>.update`: alta con email y contraseña;
// - evento `users.<id>.sessions.<sesion>.create`: las altas con OAuth nacen
//   verificadas y no emiten el de verificación, así que la primera sesión hace
//   de disparador;
// - ejecución directa desde el botón de la pantalla de espera.
export function tipoDeEntrada(evento) {
  if (!evento) return "directa";
  if (/^users\.[^.]+\.verification\.[^.]+\.update$/.test(evento)) return "verificacion";
  if (/^users\.[^.]+\.sessions\.[^.]+\.create$/.test(evento)) return "sesion";
  return "otro";
}

// El cuerpo de esos eventos es el token o la sesión, cuyo `$id` NO es el del
// usuario: el id sale del nombre del evento. En una ejecución directa, de
// `x-appwrite-user-id`; nunca del cuerpo.
export function usuarioDeLaPeticion(evento, cabeceraUsuario) {
  if (!evento) return cabeceraUsuario || null;
  const id = /^users\.([^.]+)\./.exec(evento)?.[1];
  return id && id !== "*" ? id : null;
}

export const MOTIVOS = {
  verificacion: "acaba de verificar su correo",
  sesion: "ha entrado por primera vez con el correo ya verificado (p. ej. con OAuth)",
  directa: "ha reenviado la petición desde la pantalla de espera",
};

// Qué hacer con una petición. Devuelve una de:
//   { accion: "ignorar", motivo }              (200, sin efecto)
//   { accion: "rechazar", status, reason }
//   { accion: "aceptado" }                     (ya tenía acceso)
//   { accion: "limitada", nextAllowedAt }      (dentro del límite: no avisa)
//   { accion: "avisar", datos }                (escribe la fila y avisa)
export function decidirPeticion({ entrada, user, fila, ahora, limites, labelAcceso }) {
  const labels = Array.isArray(user?.labels) ? user.labels : [];

  if (!user?.emailVerification) {
    // Una sesión de alguien sin verificar (alta con contraseña) no es un error:
    // su aviso llegará con el evento de verificación.
    if (entrada === "sesion") return { accion: "ignorar", motivo: "email-no-verificado" };
    return { accion: "rechazar", status: 403, reason: "email-no-verificado" };
  }
  if (labels.includes(labelAcceso)) {
    if (entrada === "sesion") return { accion: "ignorar", motivo: "ya-aceptado" };
    return { accion: "aceptado" };
  }
  // Las sesiones siguientes no vuelven a avisar: solo la primera.
  if (entrada === "sesion" && fila) return { accion: "ignorar", motivo: "ya-solicitado" };

  const limite = calcularLimite(fila, ahora, limites);
  if (limite.limitada) return { accion: "limitada", nextAllowedAt: limite.nextAllowedAt };

  return {
    accion: "avisar",
    datos: {
      userId: user.$id,
      email: user.email,
      name: user.name || "",
      status: "pending",
      lastRequestedAt: ahora.toISOString(),
      requestCount: Number(fila?.requestCount || 0) + 1,
      lastReason: entrada,
    },
  };
}

// Una petición cada `horas` y `maximo` en total.
export function calcularLimite(fila, ahora, { horas, maximo }) {
  if (!fila) return { limitada: false, nextAllowedAt: null };
  const ultima = fila.lastRequestedAt ? new Date(fila.lastRequestedAt) : null;
  const siguiente = ultima ? new Date(ultima.getTime() + horas * 3600_000) : null;
  const limitada = Number(fila.requestCount || 0) >= maximo || Boolean(siguiente && ahora < siguiente);
  return { limitada, nextAllowedAt: siguiente ? siguiente.toISOString() : null };
}

// Lo que se le pide a send_email.
export function peticionDeCorreo({ user, entrada, solicitudes, topic, appUrl }) {
  return {
    plantilla: "solicitud-acceso",
    topics: [topic],
    variables: {
      nombre: (user.name || "").trim() || "(sin nombre)",
      email: user.email || "",
      userId: user.$id,
      motivo: MOTIVOS[entrada] || entrada,
      solicitudes: String(solicitudes),
      enlace: enlaceAceptar(appUrl, user.$id),
    },
  };
}

// Página del frontend que ejecuta accept_user con la sesión de quien la abre.
export function enlaceAceptar(appUrl, userId) {
  return `${String(appUrl).replace(/\/+$/, "")}/#aceptar=${encodeURIComponent(userId)}`;
}

export function idDeFila(userId) {
  return String(userId).replace(/[^A-Za-z0-9._-]/g, "_").slice(0, 36);
}
