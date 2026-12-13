# Borrado de cuenta (RGPD art. 17)

## Problema

El usuario tiene que poder borrar su cuenta y todo lo que la app guarda de él, sin pedírselo a nadie. El SDK web solo puede bloquear una cuenta (`account.updateStatus`), no borrarla.

## Piezas

- **Function** (p. ej. `delete_account`), con `execute: ["users"]`, para que pueda borrarse también quien aún no está aceptado. Solo `POST`.
  - Quien se borra sale **solo** de `x-appwrite-user-id`.
  - Scopes: `users.write`, `rows.read` y `rows.write`.
- **Lista de tablas del usuario** en una variable (p. ej. `USER_TABLE_IDS`). Por cada tabla, borra las filas con `userId = <id>`, paginando.
- **Tablas con fila por usuario** (p. ej. `access_requests`): se borran por su `rowId` derivado.
- **Tablas compartidas**: se **anonimizan**, no se borran (ver [acciones-arbitradas](acciones-arbitradas.md)).
- **El usuario, al final.** Si algo falla a medias, el usuario sigue existiendo y puede reintentar. Al revés quedarían filas huérfanas que ya nadie podría pedir que se borren.
- **Frontend:**
  - un diálogo «Mis datos» con la exportación (un JSON con todo lo del usuario) y el borrado;
  - el borrado se confirma escribiendo algo, no con un solo clic;
  - después, se cierra la sesión.

## Implementación de referencia

En [`assets/referencia/`](../../assets/referencia/README.md), para adaptar:

- Function: [`functions/delete-account/`](../../assets/referencia/functions/delete-account/).
- Frontend: `borrarCuenta()` en [`frontend-react/cliente-acceso.js`](../../assets/referencia/frontend-react/cliente-acceso.js).
- Configuración: [`config/borrado-cuenta.json`](../../assets/referencia/config/borrado-cuenta.json).

## Decisiones

- Qué se anonimiza en vez de borrarse, y con qué marcador.
- El plazo para borrar las cuentas nunca aceptadas, si existe [aceptación](aceptacion.md).
- La retención de los logs de ejecución y de auditoría del servidor, que también contienen IDs.

## Trampas

- **Cada tabla nueva con `userId` tiene que entrar en la lista** y en la exportación. Si no, queda fuera del borrado sin que nadie lo note. Déjalo escrito en la documentación del proyecto, junto a la regla de crear tablas.
- **El log no debe llevar el email de quien se va**: solo el id y los recuentos.

## Verificar

1. Con una cuenta de prueba, crea datos en cada tabla de la lista y una fila compartida con otra cuenta de prueba.
2. Borra la cuenta.
3. Comprueba que:
   - no quedan filas suyas;
   - la fila compartida sigue existiendo con su lado anonimizado;
   - el usuario no existe.
