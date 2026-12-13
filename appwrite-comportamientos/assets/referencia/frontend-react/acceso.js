// Lógica pura del acceso: qué pantalla toca y qué traen la URL y el hash.
// Sin React ni Appwrite, para probarla con node --test.
// Ficha: references/comportamientos/aceptacion.md.

// Cada cuánto releen la sesión las pantallas de espera. El cambio que esperan
// pasa fuera de la pestaña (el enlace del correo se abre en otra, la label la
// pone un administrador): sin releer, el usuario se queda parado hasta recargar.
export const CADA_CUANTO_COMPROBAR_ACCESO = 60_000;

// "login" | "no-verificado" | "pendiente" | "dentro"
export function estadoParaUsuario(user, { labelAcceso = "aceptado" } = {}) {
  if (!user) return "login";
  if (!user.emailVerification) return "no-verificado";
  if (!Array.isArray(user.labels) || !user.labels.includes(labelAcceso)) return "pendiente";
  return "dentro";
}

export const ESTADOS_DE_ESPERA = new Set(["no-verificado", "pendiente"]);

// El enlace del correo de verificación vuelve con `?verify=1&userId=…&secret=…`.
// Devuelve { userId, secret } o null, y la URL sin esos parámetros, para
// limpiarla con history.replaceState en cuanto se resuelva.
export function verificacionPendiente(href) {
  const url = new URL(href);
  const p = url.searchParams;
  const datos = p.get("verify") && p.get("userId") && p.get("secret")
    ? { userId: p.get("userId"), secret: p.get("secret") }
    : null;
  for (const clave of ["verify", "userId", "secret", "expire"]) p.delete(clave);
  return { datos, urlLimpia: url.pathname + url.search + url.hash };
}

// URL a la que vuelve el enlace de verificación: la página actual, sin hash.
export function urlDeVerificacion(href) {
  const url = new URL(href);
  url.hash = "";
  url.search = "";
  url.searchParams.set("verify", "1");
  return url.toString();
}

// `#aceptar=<userId>`: el enlace del correo que reciben los administradores.
// Lo que viene del hash es texto de fuera: solo vale un id de usuario.
export function aceptarDesdeHash(hash) {
  const valor = new URLSearchParams(String(hash || "").replace(/^#/, "")).get("aceptar");
  return valor && /^[A-Za-z0-9._-]{1,36}$/.test(valor) ? valor : null;
}

// Textos para los `reason` de las Functions. El cliente nunca enseña el
// mensaje crudo de Appwrite.
export const TEXTOS_ERROR = {
  "no-admin": "Tu cuenta no puede aceptar usuarios.",
  "sin-sesion": "Inicia sesión para continuar.",
  "usuario-no-existe": "Ese usuario ya no existe. Puede que borrara su cuenta.",
  "email-no-verificado": "Confirma antes tu correo.",
  "internal-error": "No se pudo completar la operación. Inténtalo más tarde.",
};

export function textoDeError(reason) {
  return TEXTOS_ERROR[reason] || TEXTOS_ERROR["internal-error"];
}
