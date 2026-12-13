# Patrones de permisos

El frontend enseña u oculta. **Lo que protege son los permisos de Appwrite.** Cada tabla, bucket y Function se asigna a uno de estos patrones, y conviene dejarlo escrito en la documentación del proyecto.

| Patrón | Tabla / bucket | `rowSecurity` | Quién escribe | Cuándo |
| ------ | -------------- | ------------- | ------------- | ------ |
| **Contenido común** | `read("label:<acceso>")` (o `read("users")` si no hay aceptación) | false | consola o scripts con API key | catálogos, contenido que todos leen |
| **Privado por usuario** | `create("label:<acceso>")` y nada más | true | el cliente, que pone `read/update/delete("user:<id>")` en cada fila | datos de cada usuario: ver [datos-privados](comportamientos/datos-privados.md) |
| **Gestionado por rol** | `read("label:<acceso>")` y `create/update/delete("label:<rol>")` | false | usuarios con la label del rol | datos que mantiene un administrador o master |
| **Arbitrado** | `read(...)` según quién deba verlo; sin escritura | false o true | solo una Function | datos de varios usuarios o con reglas: ver [acciones-arbitradas](comportamientos/acciones-arbitradas.md) |
| **Interno** | sin permisos | false | solo Functions | registros técnicos (solicitudes de acceso, límites, colas) |

Functions:

| `execute` | Para |
| --------- | ---- |
| `[]` | solo servidor: la llaman otras Functions o se disparan por evento o por calendario |
| `["users"]` | cualquier sesión, también la de usuarios aún sin aceptar (pedir acceso, borrar la cuenta) |
| `["label:<acceso>"]` | acciones de usuarios aceptados |
| `["label:<rol>"]` | acciones de un rol, comprobadas otra vez dentro |

## Reglas

- **Nunca `any`**, salvo contenido de verdad público. **Evita `users`** en el contenido si la app restringe el acceso: deja entrar a cualquiera que se registre.
- **Un cliente no puede dar permisos a otro usuario.** Si una fila tiene que ser de dos personas, la crea una Function: es el patrón arbitrado.
- **Una referencia no da permisos**: guardar el `$id` de una fila privada en otra no le da acceso a nadie, ni se lo quita. Cada fila nueva repite sus permisos.
- **Los permisos de fila no se heredan de la tabla.** Con `rowSecurity: true`, la tabla da `create` y cada fila da el resto.
- **Al cambiar de patrón una tabla con datos**, los permisos de las filas existentes no cambian solos. Hace falta una migración, con una acción idempotente de una Function que se pueda relanzar.
- **Labels**: se ponen desde la consola, la CLI (`appwrite users update-labels`) o una Function con `users.write`. `updateLabels` **sustituye** la lista entera, así que para añadir una hay que conservar las demás.
