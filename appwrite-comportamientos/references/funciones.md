# Anatomía de una Function

Esqueleto en `assets/funcion-esqueleto/`.

## Estructura

    functions/<nombre-kebab>/
      package.json        "type": "module", dependencia node-appwrite fijada, script test
      src/main.js         entrada: identidad, servicios, E/S, respuesta
      src/<logica>.js     reglas puras, sin E/S (opcional, pero casi siempre)
      src/*.test.js       node --test sobre la lógica pura
      templates/ …        recursos que lee la Function (plantillas, etc.)

En la configuración, `$id` va en snake_case (`send_email`) y `path` es la carpeta (`functions/send-email`).

## Reglas

**Identidad.** Quien llama sale de `req.headers["x-appwrite-user-id"]`, que Appwrite pone al ejecutar con una sesión. **Nunca del cuerpo.** Si la acción necesita permisos, relee el usuario con `users.get` y comprueba sus labels dentro, además de en `execute`. Las dos barreras se ponen siempre: alguien acabará ampliando `execute` sin pensarlo.

**Clave.** Desde Appwrite 1.6, la API key dinámica con los scopes de la Function llega en la cabecera `x-appwrite-key` de cada ejecución, no en las variables de entorno:

```js
const key = req.headers["x-appwrite-key"] || process.env.APPWRITE_FUNCTION_API_KEY || process.env.APPWRITE_API_KEY;
```

El endpoint y el proyecto sí van en el entorno: `APPWRITE_FUNCTION_API_ENDPOINT` y `APPWRITE_FUNCTION_PROJECT_ID`.

**Configuración por variables.** El ID de la base de datos, los IDs de tablas, topics y otras Functions, las labels, `APP_URL` y `APP_NAME` van como variables de la Function, declaradas en el fichero de configuración. El código no lleva nombres de proyecto. Un valor por defecto vale para IDs de tabla genéricos; `DATABASE_ID` es obligatorio y falla con un mensaje claro si falta.

**Varias formas de entrar en una misma Function.** Si una Function atiende un evento y también ejecuciones directas, distingue por `x-appwrite-event`. Un evento que no esperas responde 400. No lo trates como una ejecución directa.

**El cuerpo de un evento es el recurso del evento, no el usuario.** En `users.*.verification.*.update` llega el token y en `users.*.sessions.*.create` la sesión: su `$id` es el del token o la sesión. El userId se saca del nombre del evento (`x-appwrite-event`, `users.<id>.…`) y el usuario se relee con `users.get`. En una ejecución directa el usuario sale de `x-appwrite-user-id`, nunca del cuerpo.

**Solo servidor.** Una Function que no debe lanzar ningún cliente lleva `execute: []` y, además, rechaza con 403 la ejecución directa que llegue con `x-appwrite-user-id`. Si también atiende eventos, resuelve antes la rama de eventos (`x-appwrite-event`): el rechazo es para las ejecuciones directas. Otras Functions la llaman con `functions.createExecution` usando su propia clave, y para eso necesitan el scope `execution.write`.

**Lógica pura aparte.** Las decisiones (quién puede qué, si hay que avisar, si se aplica el límite, en qué estado queda una fila) van en funciones sin E/S que reciben datos y devuelven decisiones. Es lo que se prueba con `node --test`. `main.js` solo lee, llama a la lógica y escribe.

**Errores.**

- Respuesta: `{ ok: false, reason: "<codigo-estable>", message?: "<texto para el usuario>" }`, con su status: 400 uso, 401 sin sesión, 403 sin permiso, 404 no existe, 405 método.
- Los errores de uso se lanzan con `err.status = 400` y se responden tal cual.
- Cualquier otro error es `internal-error` 500, y el detalle va solo a `error()`.
- El cliente traduce `reason` a un texto. Nunca enseña el mensaje crudo de Appwrite.

**Logs.** Usa `log()` para lo que pasó, con IDs y nunca emails ni nombres: el log de ejecuciones se conserva y también son datos personales.

**Idempotencia.** Los eventos pueden repetirse y llegar desordenados. Antes de un efecto que no se debe repetir (mandar un correo, sumar un punto), apunta en una fila que ya se hizo y compruébalo. Relee el estado actual en vez de fiarte del cuerpo del evento.

**IDs de fila derivados.** Si una tabla tiene una fila por usuario, usa como `rowId` el userId saneado: `/[^A-Za-z0-9._-]/g → "_"`, cortado a 36 caracteres. Todas las Functions que la toquen tienen que usar la misma regla.

**Carreras al crear una fila derivada.** Dos ejecuciones simultáneas sobre el mismo usuario (un evento y una petición directa, o dos Functions distintas) pueden leer las dos «no hay fila» y crearla las dos con el mismo `rowId`. La segunda recibe **409**. No es un error interno: la otra ya hizo el trabajo. Captura el 409 de `createRow`, relee la fila y vuelve a decidir con ella, o actualízala si solo tenías que apuntar algo.

**SDK.** Fija la versión de `node-appwrite` en todas las Functions del proyecto. Usa los parámetros con objeto (`users.get({ userId })`) si la versión los admite, y no mezcles estilos dentro de una misma Function.
