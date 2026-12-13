# Datos privados por usuario

## Problema

Cada usuario guarda cosas suyas (listas, configuraciones, borradores) que solo él ve y toca, en cualquier dispositivo, sin pasar por una Function.

## Piezas

- **Tabla.**
  - `rowSecurity: true`. Como permiso de tabla, **solo** `create("label:<acceso>")`, o `create("users")` si la app no restringe el acceso.
  - Columna `userId` con índice, para poder filtrar.
- **El cliente, al crear la fila**, obtiene el dueño de `account.get()` y pone los permisos de la fila: `read`, `update` y `delete` para `user:<id>`. Nada global.
- **Listar:** `Query.equal("userId", id)` con paginación por cursor. El filtro sirve para la consulta; **la privacidad la ponen los permisos de fila**, no el filtro.
- **Si faltan permisos, la tabla no existe todavía:** el frontend lo detecta y lo dice («falta publicar la tabla»), en vez de mostrar un error suelto.

## Implementación de referencia

En [`assets/referencia/`](../../assets/referencia/README.md), para adaptar:

- Configuración: [`config/datos-privados.json`](../../assets/referencia/config/datos-privados.json), plantilla de tabla privada.

## Decisiones

- **Guardar referencias o copias.** Lo normal es guardar referencias a contenido común (`"<coleccion>|<itemId>"`): así una corrección del contenido se ve en los datos del usuario. Las referencias huérfanas se enseñan como tales; no desaparecen en silencio.
- **Tamaño de los arrays y de las cadenas.** Las columnas de texto tienen `size`; un array de cadenas JSON es práctico, pero hay que validar al leer.

## Trampas

- **Sin `rowSecurity`**, un usuario aceptado lee las filas de todos.
- **Si otra tabla referencia una fila privada**, esa tabla no hereda sus permisos: cada tabla nueva repite el patrón.
- **Toda tabla nueva con `userId` entra en el [borrado de cuenta](borrado-cuenta.md)** y en la exportación de datos, si existen.

## Verificar

Con dos cuentas de prueba:

1. La cuenta A crea una fila.
2. La cuenta B no la ve al listar, y `getRow` con su id le devuelve 404 o 401.
3. La cuenta A la ve, la cambia y la borra.
