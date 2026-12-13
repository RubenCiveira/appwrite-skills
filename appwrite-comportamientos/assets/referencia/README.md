# Implementaciones de referencia

Código probado en un proyecto real y limpiado de nombres y valores de ese proyecto. Es un punto de partida **para adaptar**, no para copiar sin leer. Lo que manda es la ficha de cada comportamiento (`references/comportamientos/`); si el proyecto tiene otro frontend u otros nombres, se implementa el contrato con ellos.

| Carpeta | Comportamiento | Qué es |
| ------- | -------------- | ------ |
| `functions/send-email/` | correos (+ aviso de aceptado) | Function `send_email` con sus plantillas |
| `functions/request-access/` | aceptación | Function `request_access`: petición de acceso y aviso a administradores |
| `functions/accept-user/` | aceptación | Function `accept_user`: ver y aceptar desde el enlace del correo |
| `functions/delete-account/` | borrado de cuenta | Function `delete_account` |
| `frontend-react/` | aceptación, borrado de cuenta | Estado de acceso, pantallas de espera, página `#aceptar`, llamadas a las Functions |
| `config/` | todos | Fragmentos de `appwrite.config.json` por comportamiento |

## Functions

Cada una sigue [funciones.md](../../references/funciones.md):

- **`src/logica.js`:** las reglas puras, sin E/S.
- **`src/*.test.js`:** sus tests. Se pasan con `npm test` (`node --test`) y no necesitan Appwrite ni dependencias instaladas.
- **`src/main.js`:** la entrada, la E/S y la respuesta.

Al adaptarlas:

1. **Copia la carpeta** a la de Functions del proyecto y fija la misma versión de `node-appwrite` que usen las demás.
2. **Las variables obligatorias no tienen valor por defecto** (`DATABASE_ID`, `APP_URL`, `APP_NAME`, `ADMIN_TOPIC_ID`, `USER_TABLE_IDS`). Si faltan, la ejecución falla con «Falta la variable …» en lugar de funcionar por casualidad con el valor de otro proyecto.
3. **Los textos de las plantillas** (`send-email/templates/`) son de ejemplo. `{{app}}` y `{{url}}` salen de `APP_NAME` y `APP_URL`.
4. **Pasa los tests** antes de publicar, y publica cada Function con sus variables (ver abajo).

## Frontend (React)

- **`acceso.js`:** lógica pura, con `acceso.test.js` (`npm test`). Contiene `estadoParaUsuario`, la lectura y limpieza de `?verify=1&userId&secret`, la validación de `#aceptar=<userId>` y los textos de error por `reason`.
- **`cliente-acceso.js`:** las llamadas con el SDK web de Appwrite (`crearClienteAcceso(client, ids)`).
- **`useEstadoAcceso.js`:** el hook que resuelve la verificación al arrancar, lee la sesión y relee cada minuto mientras se está en una pantalla de espera.
- **`PantallasEspera.jsx`** y **`AceptarUsuario.jsx`:** las pantallas. Los textos y las clases CSS son de ejemplo.

Cómo se encaja en la app:

```jsx
const acceso = crearClienteAcceso(client, { requestAccessFunctionId: "request_access", acceptUserFunctionId: "accept_user", deleteAccountFunctionId: "delete_account" });

function App() {
  const { estado, usuario, recargar } = useEstadoAcceso(acceso, { labelAcceso: "aceptado" });
  const aceptar = aceptarDesdeHash(window.location.hash); // y escucha hashchange
  const salir = async () => { await acceso.cerrarSesion(); recargar(); };

  if (estado === "cargando") return <Cargando />;
  if (aceptar && usuario) return <AceptarUsuario acceso={acceso} userId={aceptar} onCerrar={…} />; // antes que las de espera
  if (estado === "login") return <Login />; // conserva el hash: tras entrar se abre #aceptar
  if (estado === "no-verificado") return <PantallaNoVerificado acceso={acceso} onCerrarSesion={salir} />;
  if (estado === "pendiente") return <PantallaPendiente acceso={acceso} onCerrarSesion={salir} />;
  return <LaApp />;
}
```

Tras registrarse con email y contraseña hay que llamar a `acceso.enviarVerificacion()`.

## Configuración (`config/`)

Un fragmento de `appwrite.config.json` por comportamiento, más `base-de-datos.json` si el proyecto aún no tiene base de datos. Cada uno trae una clave `_leeme` con lo que hay que hacer fuera del fichero (proveedor SMTP, suscriptores del topic, labels a mano).

1. Copia cada entrada en la lista del mismo nombre (`tables`, `topics`, `functions`) del fichero del proyecto. No copies `_leeme`.
2. **Rellena cada `<<RELLENAR: …>>`** y comprueba que no queda ninguno:

   ```bash
   grep -n RELLENAR appwrite.config.json
   ```

3. Publica pieza a pieza según [publicar-y-verificar.md](../../references/publicar-y-verificar.md). **Comprueba después que las variables han llegado**: según la versión de la CLI, el `push` puede no subirlas aunque le pases `--with-variables`.

   ```bash
   appwrite push tables
   appwrite push topics
   appwrite push functions --function-id <id> --with-variables
   ```

4. Comprueba que cada Function del fichero está publicada y tiene sus variables:

   ```bash
   appwrite functions list --json
   appwrite functions list-variables --function-id <id> --json
   ```

   Si faltan variables, créalas una a una y vuelve a publicar la Function:

   ```bash
   appwrite functions create-variable --function-id <id> --key <clave> --value <valor>
   ```
