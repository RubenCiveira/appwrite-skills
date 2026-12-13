// Llamadas del frontend para los comportamientos de aceptación y borrado de
// cuenta, con el SDK web de Appwrite (paquete `appwrite`).
//
//   const acceso = crearClienteAcceso(client, {
//     requestAccessFunctionId: "request_access",
//     acceptUserFunctionId: "accept_user",
//     deleteAccountFunctionId: "delete_account",
//   });
//
// Los errores de las Functions llegan como Error con `.reason`, para que la
// pantalla los traduzca con textoDeError() (acceso.js).

import { Account, Functions } from "appwrite";
import { urlDeVerificacion } from "./acceso.js";

export function crearClienteAcceso(client, ids) {
  const account = new Account(client);
  const functions = new Functions(client);

  async function ejecutar(functionId, cuerpo) {
    let ejecucion;
    try {
      ejecucion = await functions.createExecution({ functionId, body: JSON.stringify(cuerpo), method: "POST" });
    } catch (err) {
      // Appwrite corta antes de ejecutar si la sesión no cumple `execute`.
      if (err?.code === 401) throw conReason("no-admin");
      // Function sin publicar: «Function with the requested ID could not be found».
      if (err?.code === 404) throw conReason("internal-error", `La Function ${functionId} no está publicada`);
      throw err;
    }
    let respuesta = {};
    try { respuesta = JSON.parse(ejecucion.responseBody || "{}"); } catch { /* respuesta no JSON */ }
    if (ejecucion.responseStatusCode >= 400 || respuesta.ok === false) {
      throw conReason(respuesta.reason || "internal-error");
    }
    return respuesta;
  }

  return {
    // null si no hay sesión.
    async usuarioDeSesion() {
      try {
        return await account.get();
      } catch (err) {
        if (err?.code === 401) return null;
        throw err;
      }
    },

    enviarVerificacion() {
      return account.createVerification(urlDeVerificacion(window.location.href));
    },

    completarVerificacion({ userId, secret }) {
      return account.updateVerification(userId, secret);
    },

    // Botón «Reenviar petición» de la pantalla de espera. El usuario lo pone
    // Appwrite (x-appwrite-user-id): el cuerpo va vacío a propósito.
    // Devuelve { status, rateLimited?, nextAllowedAt? }.
    pedirAcceso() {
      return ejecutar(ids.requestAccessFunctionId, {});
    },

    async verSolicitud(userId) {
      return (await ejecutar(ids.acceptUserFunctionId, { accion: "ver", userId })).usuario;
    },

    async aceptarUsuario(userId) {
      return (await ejecutar(ids.acceptUserFunctionId, { accion: "aceptar", userId })).usuario;
    },

    // Después hay que cerrar la sesión local y limpiar lo que la app guarde en
    // el navegador (localStorage…): el usuario ya no existe.
    borrarCuenta() {
      return ejecutar(ids.deleteAccountFunctionId, {});
    },

    cerrarSesion() {
      return account.deleteSession("current");
    },
  };
}

function conReason(reason, mensaje = reason) {
  const err = new Error(mensaje);
  err.reason = reason;
  return err;
}
