// Hook del estado de acceso: resuelve el enlace de verificación al arrancar,
// lee la sesión y, mientras se está en una pantalla de espera, la relee cada
// minuto y al volver a la pestaña para avanzar sola.
//
//   const { estado, usuario, error, recargar } = useEstadoAcceso(acceso, { labelAcceso: "aceptado" });

import { useCallback, useEffect, useState } from "react";
import { CADA_CUANTO_COMPROBAR_ACCESO, ESTADOS_DE_ESPERA, estadoParaUsuario, verificacionPendiente } from "./acceso.js";

export function useEstadoAcceso(acceso, { labelAcceso = "aceptado" } = {}) {
  const [usuario, setUsuario] = useState(null);
  const [estado, setEstado] = useState("cargando"); // + los de estadoParaUsuario, y "error"
  const [error, setError] = useState("");

  const aplicar = useCallback((user) => {
    setUsuario(user);
    setEstado(estadoParaUsuario(user, { labelAcceso }));
  }, [labelAcceso]);

  // Arranque: primero la verificación pendiente (si se vuelve del enlace del
  // correo), después la sesión.
  useEffect(() => {
    let cancelado = false;
    (async () => {
      const { datos, urlLimpia } = verificacionPendiente(window.location.href);
      if (datos) {
        try {
          await acceso.completarVerificacion(datos);
        } catch {
          if (!cancelado) setError("No se pudo completar la verificación. El enlace puede haber caducado.");
        }
        window.history.replaceState(null, "", urlLimpia);
      }
      try {
        const user = await acceso.usuarioDeSesion();
        if (!cancelado) aplicar(user);
      } catch {
        if (!cancelado) { setError("No se pudo comprobar la sesión."); setEstado("error"); }
      }
    })();
    return () => { cancelado = true; };
  }, [acceso, aplicar]);

  // Sondeo de las pantallas de espera.
  useEffect(() => {
    if (!ESTADOS_DE_ESPERA.has(estado)) return;
    let cancelado = false;
    let comprobando = false;
    const comprobar = async () => {
      if (comprobando || document.visibilityState === "hidden") return;
      comprobando = true;
      try {
        const user = await acceso.usuarioDeSesion();
        if (!cancelado && estadoParaUsuario(user, { labelAcceso }) !== estado) aplicar(user);
      } catch {
        // Un fallo de red no saca de la pantalla: se reintenta en la siguiente vuelta.
      } finally {
        comprobando = false;
      }
    };
    const intervalo = setInterval(comprobar, CADA_CUANTO_COMPROBAR_ACCESO);
    document.addEventListener("visibilitychange", comprobar);
    return () => {
      cancelado = true;
      clearInterval(intervalo);
      document.removeEventListener("visibilitychange", comprobar);
    };
  }, [acceso, aplicar, estado, labelAcceso]);

  const recargar = useCallback(async () => {
    setError("");
    try { aplicar(await acceso.usuarioDeSesion()); } catch { setError("No se pudo comprobar la sesión."); }
  }, [acceso, aplicar]);

  return { estado, usuario, error, setError, recargar };
}
