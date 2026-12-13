# Acciones arbitradas por una Function

## Problema

Hay datos que son de varios usuarios a la vez (una partida entre dos, una reserva, un equipo), o cuyas reglas no puede decidir el cliente: quién cierra, con qué resultado, en qué estado puede pasar a cuál. Appwrite no deja que un cliente conceda permisos a otro usuario. Y si el cliente pudiera escribir la fila, se saltaría las reglas editándola a mano.

## Piezas

- **Tablas arbitradas.** Lectura para quien deba verlas: la label de acceso, o los participantes fila a fila. **Sin escritura para nadie.**
- **Una Function por dominio** (p. ej. `partidas`), con `execute: ["label:<acceso>"]`:
  - el cuerpo es `{ accion: "<verbo>", ... }` y el `switch` de acciones va en `main.js`;
  - quien llama sale de `x-appwrite-user-id`, y se releen sus labels (acceso, roles);
  - cada acción carga la fila, llama a la regla pura y escribe el resultado.
- **Las reglas, en un módulo puro** (p. ej. `reglas.js`):
  - funciones `(fila, quien, entrada) → cambios`, o lanzan un error de regla con `codigo` y `status`;
  - ahí se deciden los estados permitidos (`pendiente → en_curso → cerrada`), quién puede qué y los permisos de las filas que se crean;
  - se prueban con `node --test`.
- **Escritura directa acotada** (opcional). Si una parte cambia demasiado a menudo para pasar por la Function (el estado en vivo de cada participante), la Function crea esas filas con `update` solo para su dueño y lectura para los demás participantes. Al cerrar, retira el `update`.
- **Una acción idempotente de reparación** (p. ej. `mesa`), que crea las filas que falten y les vuelve a poner los permisos actuales. Sirve de migración cuando cambian los permisos y de arreglo cuando el cliente no ve lo que debería.
- **El cliente** llama a la Function con un helper `accion(nombre, datos)` y traduce `reason` a un texto. Las reglas visibles en el frontend (qué botones enseñar) son una copia **orientativa**: la que manda es la de la Function.

## Implementación de referencia

En [`assets/referencia/`](../../assets/referencia/README.md), para adaptar:

- Function: parte de [`assets/funcion-esqueleto/`](../../assets/funcion-esqueleto/).
- Configuración: [`config/acciones-arbitradas.json`](../../assets/referencia/config/acciones-arbitradas.json), plantilla de tabla y Function.

## Decisiones

- Los estados y las transiciones de la entidad, y quién puede hacer cada una: participantes, roles como master o admin.
- Qué parte va arbitrada y qué parte, si alguna, admite escritura directa.
- Qué ve cada uno: lectura para todos los aceptados, o solo para los participantes.

## Trampas

- **Si la regla vive solo en el frontend, no es una regla.** Una regla que importa tiene que estar en la Function.
- **Los permisos de las filas existentes no cambian al cambiar el código.** Hace falta la acción de reparación.
- **Realtime solo entrega lo que el usuario puede leer.** Si los participantes deben verse en vivo, los permisos de lectura tienen que incluirlos.
- **Borrado de cuenta:** las filas compartidas no se borran, se **anonimizan**. El lado de quien se va pasa a un marcador como `"eliminado"`, para que los demás conserven su historial.

## Verificar

1. Tests de todas las transiciones válidas e inválidas en el módulo puro.
2. Una ejecución real de cada acción con cuentas de prueba.
3. Un intento de escribir la fila directamente desde el cliente, que debe fallar.
4. Un participante intenta una acción que no le toca, y recibe 403 con su `reason`.
