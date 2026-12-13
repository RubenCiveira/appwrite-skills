# Aceptación manual de usuarios

Depende de [correos](correos.md).

## Problema

Cualquiera puede registrarse, pero solo usa la app quien un administrador acepta. El usuario no puede quedarse esperando sin saber nada, y el administrador no debería tener que entrar en la consola de Appwrite para aceptar.

## Piezas

- **Labels.** Se ponen a mano o con `accept_user`:
  - de acceso (p. ej. `aceptado`);
  - de administrador (p. ej. `admin`).
- **Permisos.** Todo el contenido y los datos de usuario se restringen a la label de acceso ([permisos.md](../permisos.md)). Es lo que de verdad cierra la puerta.
- **Tabla interna `access_requests`.** Una fila por usuario, con `rowId` derivado del userId. Columnas:
  - `userId`, `email`, `name`, `status` (`pending` o `accepted`), `requestCount`, `lastRequestedAt`, `lastReason`;
  - `acceptedNotifiedAt`, para no avisar dos veces.

  Patrón *interno*.
- **Topic de administradores** (p. ej. `admin_user_review`), con cada administrador suscrito con su target de email.
- **Function de petición** (p. ej. `request_access`), con `execute: ["users"]`. Entra de tres formas:
  - por el evento `users.*.verification.*.update` (alta con contraseña);
  - por el evento `users.*.sessions.*.create`, si hay OAuth: solo avisa cuando el usuario está verificado, no está aceptado y **aún no tiene fila**; las demás sesiones no hacen nada;
  - o la lanza el propio usuario desde la pantalla de espera, y entonces se identifica por `x-appwrite-user-id` (nunca por el cuerpo).

  En los eventos el userId sale del **nombre del evento** (`x-appwrite-event`, `users.<id>.…`): el cuerpo es el token o la sesión, y su `$id` no es el del usuario.

  Exige el correo verificado y actualiza la fila. Tiene un límite: una petición cada N horas y M en total. Si no está limitada, manda la plantilla `solicitud-acceso` al topic con el enlace `APP_URL/#aceptar=<userId>`.
- **Function de aceptar** (p. ej. `accept_user`), con `execute: ["label:admin"]`, y vuelve a comprobar la label dentro. Cuerpo `{ accion: "ver" | "aceptar", userId }`:
  - `ver` devuelve los datos del usuario y su solicitud, porque el SDK web no puede leer a otros usuarios;
  - `aceptar` añade la label conservando las demás y pone la fila en `accepted`.
- **Aviso al aceptado.** La Function de correos escucha `users.*.update.labels`. Si el usuario tiene la label de acceso y su fila no tiene `acceptedNotifiedAt`, le manda `acceso-aceptado` y lo apunta. Si no hay fila (usuario aceptado sin pasar por la solicitud), la crea. Así funciona aunque la label se ponga desde la consola.
- **Frontend:**
  - `estadoParaUsuario(user)` devuelve `login`, `no-verificado`, `pendiente` o `dentro`;
  - cada estado de espera es una pantalla que explica qué pasa y qué viene después, con su acción: reenviar la verificación, o reenviar la petición enseñando `nextAllowedAt` si está limitada;
  - las pantallas de espera **releen la sesión** cada minuto y al volver a la pestaña, y avanzan solas;
  - la verificación vuelve a la app con `?verify=1&userId&secret`, que se resuelve al arrancar y se limpia de la URL;
  - la página `#aceptar=<userId>` valida el id, enseña los datos con `ver` y **acepta solo al pulsar el botón**.

## Implementación de referencia

En [`assets/referencia/`](../../assets/referencia/README.md), para adaptar:

- Functions: [`functions/request-access/`](../../assets/referencia/functions/request-access/) y [`functions/accept-user/`](../../assets/referencia/functions/accept-user/). El aviso al aceptado está en [`functions/send-email/`](../../assets/referencia/functions/send-email/).
- Frontend: [`frontend-react/`](../../assets/referencia/frontend-react/): estado de acceso, pantallas de espera con sondeo y página `#aceptar`.
- Configuración: [`config/aceptacion.json`](../../assets/referencia/config/aceptacion.json), más la de correos.

## Decisiones

- Los nombres de las labels, y si hay varios niveles de acceso.
- Quién administra y cómo se le da la label: suele ser a mano en la consola.
- Si hay OAuth. Sus usuarios nacen verificados y no salta el evento de verificación: hace falta el disparador de sesión.
- El límite de peticiones.
- El plazo para borrar las cuentas nunca aceptadas, si hay política de privacidad.

## Flujo

    registro → correo de verificación → [enlace] → evento verificación → request_access
      → fila pending + correo solicitud-acceso al topic
    alta OAuth (ya verificada) → evento sesión → request_access
      → sin fila: fila pending + correo solicitud-acceso │ con fila: nada
    usuario: pantalla pendiente (sondeo; botón reenviar con límite)
    admin: enlace #aceptar → ver → [Aceptar] → accept_user → label aceptado
      → evento labels → send_email: acceso-aceptado (una vez) → pantalla pendiente entra sola

## Trampas

- **Abrir el enlace no puede aceptar.** Los antivirus y los clientes de correo abren los enlaces solos. Aceptar es un POST que se lanza al pulsar el botón.
- **El evento de labels salta con cualquier cambio de labels** (por ejemplo, al hacer a alguien master). Sin `acceptedNotifiedAt`, el usuario recibiría otro «ya tienes acceso».
- **Sin el disparador de sesión, las altas con OAuth no avisan a nadie**: el usuario llega directo a «pendiente» y la petición solo sale si pulsa el botón.
- **El evento de sesión y el botón llegan a la vez.** Las dos ejecuciones leen «sin fila» y las dos la crean: la segunda recibe 409 y, si no se captura, termina en 500. Ante el 409 se relee la fila y se vuelve a decidir: la sesión queda en «ya solicitado» y el botón en «limitada», con un solo correo. Lo mismo vale para el aviso al aceptado, que también puede crear la fila.
- **El cuerpo del evento no es el usuario.** Tomar `body.$id` da el id del token o de la sesión, `users.get` devuelve 404 y la Function termina en `missing-user` sin avisar.
- **Dos Functions con el evento de verificación mandan dos correos al administrador.** Si el proyecto ya tenía una, sustitúyela.
- **El host de `APP_URL` tiene que ser una plataforma Web**, para que valgan la URL de verificación y las llamadas de la página de aceptar.
- **Sin el sondeo**, el usuario aceptado sigue viendo «pendiente» hasta que recarga. Es la queja que originó el comportamiento.

## Verificar

Con una cuenta propia que ya tenga las labels de acceso y de administrador:

1. **Aviso al aceptado.** Reescribe sus labels sin cambiarlas:
   - la Function de correos registra `avisado` y el mensaje sale `sent`;
   - repítelo: ahora debe registrar `ya-avisado`.
2. **Solicitud a los administradores.** Con una cuenta de prueba nueva: registro, verificación, y comprueba que `request_access` termina en `completed` con trigger `event` y que el correo llega al topic. Si hay OAuth, repítelo con una cuenta nueva de ese proveedor, sin pulsar el botón.
3. **Aceptación.** Abre el enlace como administrador, pulsa «Aceptar», y la pantalla pendiente de la cuenta de prueba debe entrar sola en un minuto.
