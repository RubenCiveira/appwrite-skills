# Correos con plantillas

## Problema

Mandar correos desde el servidor (avisos, confirmaciones, notificaciones) con textos versionados en el repo y no repartidos por el código. Un solo sitio que manda correos, y que ningún cliente puede usar como relé.

## Piezas

- **Function de envío** (p. ej. `send_email`). Patrón *solo servidor*: `execute: []` y rechazo de las ejecuciones con `x-appwrite-user-id`.
  - Entrada: `{ plantilla, usuarios?: [userId], topics?: [topicId], variables }`.
  - Salida: `{ ok, plantilla, messageId }`.
  - Scopes: `messages.write`, más los que pidan sus reacciones a eventos.
  - Variables: `APP_NAME`, `APP_URL` y los IDs que use.
- **Plantillas** en `templates/<nombre>.html`, dentro de la carpeta de la Function, para que se desplieguen con ella:

  ```html
  ---
  asunto: {{app}}: ya tienes acceso
  ---
  <p>Hola, {{nombre}}:</p>
  ```

  - El motor es poco: separar la cabecera, sustituir `{{variable}}` escapando como HTML en el cuerpo (en el asunto no) y **fallar si falta una variable**.
  - El nombre de la plantilla solo admite `[a-z0-9-]`, así que no puede salir de la carpeta.
  - `app` y `url` se inyectan siempre.
- **Proyecto:** un proveedor SMTP en Messaging, y los topics que hagan falta con sus suscriptores. Los destinatarios individuales necesitan un *target* de email.
- **Quién la usa:** otras Functions, con `functions.createExecution({ functionId, async: false, body })` y el scope `execution.write`. También puede reaccionar a eventos directamente, como el aviso de «aceptado» del comportamiento de [aceptación](aceptacion.md).

## Implementación de referencia

En [`assets/referencia/`](../../assets/referencia/README.md), para adaptar:

- Function: [`functions/send-email/`](../../assets/referencia/functions/send-email/), con sus plantillas.
- Configuración: [`config/correos.json`](../../assets/referencia/config/correos.json).

## Decisiones

- Si es una Function común o una por dominio. Por defecto, **una**: un solo remitente, un solo motor y un solo sitio para las plantillas.
- Si manda HTML o texto, y con qué estilo. Los estilos van en línea, porque los clientes de correo ignoran `<style>`.
- Qué eventos atiende directamente y cuáles le llegan desde otra Function.

## Trampas

- **Sin proveedor SMTP no da ningún error en la ejecución**: el mensaje se queda en `failed` en Messaging. Míralo ahí.
- **Una plantilla con la cabecera mal escrita solo falla al usarse.** Un test que cargue todas las plantillas del directorio con datos de ejemplo lo detecta antes.
- **Si se ejecuta desde un cliente, es un relé de spam con el remitente del proyecto.** Las dos barreras de *solo servidor* no son opcionales.

## Verificar

1. Lanza una ejecución directa a una cuenta del propio desarrollador.

   ```bash
   appwrite functions create-execution --function-id send_email --body '{"plantilla":"…","usuarios":["<tu id>"],"variables":{…}}'
   ```

2. Comprueba que la ejecución termina en `completed` 200.
3. Comprueba que el mensaje aparece en `sent` en `list-messages` y que llega al buzón.
