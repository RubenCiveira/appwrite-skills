// Pantallas de espera del comportamiento de aceptación. Cada una explica qué
// pasa, qué viene después y ofrece una acción. Los textos son de ejemplo:
// adáptalos al producto. Las clases CSS son las del proyecto de origen.

import { useState } from "react";
import { textoDeError } from "./acceso.js";

export function PantallaEstado({ titulo, detalle, ayuda, accion, onAccion, accionSecundaria, onAccionSecundaria, error }) {
  return (
    <div className="pantalla-acceso">
      <div className="panel pantalla-estado">
        <p>{titulo}</p>
        {detalle && <p className="tenue">{detalle}</p>}
        {ayuda && <p className="tenue">{ayuda}</p>}
        {error && <p className="error" role="alert">{error}</p>}
        <div className="pantalla-acciones">
          {accion && <button className="btn btn-primario" onClick={onAccion}>{accion}</button>}
          {accionSecundaria && <button className="btn" onClick={onAccionSecundaria}>{accionSecundaria}</button>}
        </div>
      </div>
    </div>
  );
}

export function PantallaNoVerificado({ acceso, onCerrarSesion }) {
  const [info, setInfo] = useState("");
  const [error, setError] = useState("");
  const reenviar = async () => {
    setError("");
    try {
      await acceso.enviarVerificacion();
      setInfo("Correo de verificación reenviado.");
    } catch {
      setError("No se pudo reenviar el correo de verificación.");
    }
  };
  return (
    <PantallaEstado
      titulo="Confirma tu correo para terminar el registro"
      detalle={info || "Te hemos enviado un correo de verificación. Hace falta confirmar que la dirección existe y que eres tú quien ha creado la cuenta."}
      ayuda="Abre el enlace del correo: esta página se actualizará sola y tu cuenta pasará a revisión. Si no encuentras el mensaje, revisa spam o promociones."
      accion="Reenviar correo de verificación"
      onAccion={reenviar}
      accionSecundaria="Cerrar sesión"
      onAccionSecundaria={onCerrarSesion}
      error={error}
    />
  );
}

export function PantallaPendiente({ acceso, onCerrarSesion }) {
  const [info, setInfo] = useState("");
  const [error, setError] = useState("");
  const pedir = async () => {
    setError("");
    try {
      const r = await acceso.pedirAcceso();
      setInfo(r.rateLimited && r.nextAllowedAt
        ? `Ya hay una solicitud reciente. Podrás reenviarla después de ${new Date(r.nextAllowedAt).toLocaleString()}.`
        : "Solicitud enviada a los administradores.");
    } catch (err) {
      setError(textoDeError(err.reason));
    }
  };
  return (
    <PantallaEstado
      titulo="Cuenta pendiente de autorización"
      detalle={info || "Tu correo ya está verificado, pero el acceso lo concede un administrador."}
      ayuda="Cuando te acepten te avisaremos por correo y, si tienes esta página abierta, entrará sola. Puedes reenviar la petición si crees que no llegó."
      accion="Reenviar petición de acceso"
      onAccion={pedir}
      accionSecundaria="Cerrar sesión"
      onAccionSecundaria={onCerrarSesion}
      error={error}
    />
  );
}
