# Publicar y verificar

## Configuración declarativa

Las tablas, los topics, los buckets y las Functions (con sus `vars`, `scopes`, `events` y `execute`) van en el fichero de configuración de la CLI, versionado. Lo que se cambie a mano en la consola se vuelve a llevar al fichero. Si no, el siguiente `push` lo deshace o lo pisa.

Al editar ese fichero, sigue su formato tal como está: una fila por columna, la indentación que tenga. Reformatearlo entero ensucia el diff y esconde el cambio de verdad.

**Ojo con `pull`:** reemplaza el fichero local con el estado del servidor. Revisa el diff después de cada uno.

## Publicar pieza a pieza

```bash
appwrite push tables                 # elige SOLO las tablas tocadas
appwrite push topics
echo YES | appwrite push functions --function-id <id> --with-variables
```

Las Functions se publican **una a una y todas**: una Function que está en el fichero y en el repo pero nunca se publicó no da ningún aviso. Tras publicar, compara las que declara el fichero con las del servidor:

```bash
appwrite functions list --json    # cada $id del fichero tiene que estar, con "live": true
```

Para añadir una columna a una tabla con datos, es más seguro crearla directamente que empujar la tabla:

```bash
appwrite tables-db create-datetime-column --database-id <db> --table-id <t> --key <col> --required false
```

Después se refleja en el fichero de configuración.

## Trampas

- **`push functions` pregunta** («Are you sure…? (YES/NO)») cuando algo difiere, por ejemplo `specification`. Sin terminal se queda colgado o revienta con `ERR_USE_AFTER_CLOSE`. Pásale `echo YES |` o, si la CLI lo admite, `--force`.
- **Una Function sin publicar** se ve desde el cliente como «Function with the requested ID could not be found» y, según cómo trate el frontend ese error, como una pantalla que no hace nada.
- **Las columnas de texto sin `"encrypt": false`** hacen que algunas versiones de la CLI crean que han cambiado: las **borran y las recrean**, y con ellas los datos y los índices. Antes de un `push tables`, lee la tabla de cambios. Si dice `recreating`, para y arregla el fichero.
- **El `push` no garantiza que las variables lleguen.** Sin `--with-variables` no las sube, y en algunas versiones de la CLI (la 12, por ejemplo) ni con esa opción se publican las `vars` del fichero de configuración. Ninguno de los dos casos avisa. Si el código tiene valores por defecto (`process.env.DATABASE_ID || "mi_db"`), la Function funciona igual mientras coincidan, y el fallo no se ve: por eso las variables obligatorias no llevan valor por defecto. Compruébalo siempre con `appwrite functions list-variables --function-id <id>`, y si faltan, créalas con `appwrite functions create-variable --function-id <id> --key <k> --value <v>` y vuelve a publicar la Function para que las tome.
- **La clave no está en el entorno**, sino en `x-appwrite-key` (ver [funciones.md](funciones.md)). El síntoma: «Faltan variables … API key».
- **CORS y URLs de redirección:** cada host desde el que se usa la app tiene que estar dado de alta como plataforma Web. Eso afecta también a las URLs de verificación de correo y de OAuth.

  ```bash
  appwrite projects create-platform --project-id <p> --type web --name <host> --hostname <host>
  curl -sI -X OPTIONS <endpoint>/account -H "Origin: https://<host>" -H "X-Appwrite-Project: <p>" | grep -i allow-origin
  ```

  Cuando un dominio deja de usarse, se borra su plataforma.
- **Messaging:**
  - sin proveedor SMTP, el mensaje se crea pero queda `failed`;
  - un usuario solo recibe correos si tiene un *target* de email (se crea al registrarse con email; compruébalo con `appwrite users list-targets`);
  - un topic sin suscriptores no manda a nadie.
- **Eventos:**
  - el filtro va en `events` de la Function (`users.*.update.labels`, `users.*.verification.*.update`, `users.*.sessions.*.create`, `databases.*.tables.<t>.rows.*.create`…);
  - si una Function escribe en lo mismo que la dispara, provoca un bucle;
  - las altas con OAuth nacen con el correo verificado y **no emiten** `users.*.verification.*.update`; su primer evento propio es el de sesión;
  - para comprobar que un evento dispara la Function, mira el `trigger` de sus ejecuciones (`appwrite functions list-executions`): si solo hay `http`, el evento no llegó.

## Qué cuenta como verificado

1. **Tests:** `npm test` de la lógica pura de cada Function tocada.
2. **Despliegue:** la Function desplegada, con el `deploymentId` activo en `ready` y sus variables publicadas (`list-variables`).
3. **Ejecución real:** una ejecución de verdad, por evento o directa, que termina en `completed` con el status esperado.

   ```bash
   appwrite functions list-executions --function-id <id>
   ```

4. **Efecto comprobado:** la fila escrita, la label puesta, el mensaje en `sent` sin `deliveryErrors` (`appwrite messaging list-messages`).
5. **Repetición:** en lo que deba ser idempotente, repite el disparo y confirma que no hay segundo efecto.

Prueba con cuentas propias del desarrollador o de prueba. **No se dispara nada sobre usuarios reales sin preguntar**, ni correos, ni labels, ni borrados. Para provocar un evento de labels sin cambiar nada, reescribe las mismas labels.
