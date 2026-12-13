// Página de `#aceptar=<userId>`: el enlace del correo de solicitud de acceso.
//
// Abrirla no acepta a nadie, solo enseña a quién se va a aceptar. Los clientes
// de correo y los antivirus abren los enlaces solos, así que la acción espera a
// que alguien pulse el botón. Todo pasa por la Function accept_user, que exige
// la label de administrador a la sesión.
//
// Va por encima de cualquier otra pantalla, también de las de espera: quien la
// abre es un administrador, y si no lo es, que se lo diga esta página. Sin
// sesión, el login va primero y el hash se conserva.

import { useEffect, useState } from "react";
import { textoDeError } from "./acceso.js";

const fecha = (iso) => (iso ? new Date(iso).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" }) : "—");

export default function AceptarUsuario({ acceso, userId, onCerrar }) {
  const [usuario, setUsuario] = useState(null);
  const [estado, setEstado] = useState("cargando"); // cargando | listo | aceptando | aceptado | error
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelado = false;
    setEstado("cargando");
    setError("");
    acceso.verSolicitud(userId)
      .then((u) => { if (!cancelado) { setUsuario(u); setEstado(u.aceptado ? "aceptado" : "listo"); } })
      .catch((err) => { if (!cancelado) { setError(textoDeError(err.reason)); setEstado("error"); } });
    return () => { cancelado = true; };
  }, [acceso, userId]);

  const aceptar = async () => {
    setEstado("aceptando");
    setError("");
    try {
      setUsuario(await acceso.aceptarUsuario(userId));
      setEstado("aceptado");
    } catch (err) {
      setError(textoDeError(err.reason));
      setEstado("listo");
    }
  };

  return (
    <div className="pantalla-acceso">
      <div className="panel pantalla-estado" role={estado === "cargando" ? "status" : undefined}>
        <p>{estado === "aceptado" ? "Usuario aceptado" : "Solicitud de acceso"}</p>

        {usuario && (
          <dl className="aceptar-datos">
            <dt>Nombre</dt><dd>{usuario.nombre || "—"}</dd>
            <dt>Email</dt><dd>{usuario.email || "—"}</dd>
            <dt>Email verificado</dt><dd>{usuario.emailVerificado ? "Sí" : "No"}</dd>
            <dt>Alta</dt><dd>{fecha(usuario.alta)}</dd>
            {usuario.solicitud && (
              <>
                <dt>Solicitudes</dt><dd>{usuario.solicitud.solicitudes}</dd>
                <dt>Última</dt><dd>{fecha(usuario.solicitud.ultima)}</dd>
              </>
            )}
          </dl>
        )}

        {estado === "listo" && usuario && !usuario.emailVerificado && (
          <p className="tenue">Todavía no ha verificado su correo: aunque lo aceptes, no entrará hasta que lo haga.</p>
        )}
        {estado === "aceptado" && <p className="tenue">Ya tiene acceso. Recibirá un correo de aviso.</p>}
        {error && <p className="error" role="alert">{error}</p>}

        <div className="pantalla-acciones">
          {(estado === "listo" || estado === "aceptando") && (
            <button className="btn btn-primario" onClick={aceptar} disabled={estado === "aceptando"}>
              {estado === "aceptando" ? "Aceptando…" : "Aceptar"}
            </button>
          )}
          <button className="btn" onClick={onCerrar}>Volver</button>
        </div>
      </div>
    </div>
  );
}
