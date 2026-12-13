# appwrite-comportamientos

Skill de [Claude Code](https://docs.claude.com/en/docs/claude-code) para construir backends sobre [Appwrite](https://appwrite.io) con unas convenciones comunes. Además trae un catálogo de comportamientos ya resueltos y probados en un proyecto real.

> La skill está escrita en español, igual que sus ejemplos y los textos de usuario que propone.

## Qué es un «comportamiento»

Algo que la app sabe hacer y que en Appwrite queda repartido en varias piezas: tablas, permisos, eventos, una o varias Functions y estados del frontend. Si una pieza falla, el comportamiento entero falla, muchas veces sin dar ningún error. Por ejemplo, una Function sin publicar, un evento que nunca llega o un permiso demasiado abierto.

La skill recoge tres cosas:

- **El núcleo:** cómo se construye cualquier comportamiento. Explica de dónde sale la identidad de quien llama, cómo se separa la lógica pura de la E/S, el formato de errores, los patrones de permisos y qué hace falta para darlo por verificado.
- **El catálogo:** comportamientos ya resueltos, descritos como contratos (piezas, decisiones, flujo, trampas y cómo verificarlos). Cada proyecto los implementa con sus propios nombres.
- **Implementaciones de referencia:** las Functions de los comportamientos con sus tests, un frontend en React y fragmentos de `appwrite.config.json` en los que solo hay que rellenar lo propio del proyecto. Son para adaptar, no para pegar tal cual: lo que manda es el contrato.

## Catálogo

| Comportamiento | Resuelve |
| -------------- | -------- |
| Correos con plantillas | Mandar correos desde el servidor, con las plantillas versionadas junto a la Function y sin que un cliente pueda usarla como relé de spam. |
| Aceptación manual | Solo entran usuarios aceptados a mano. El usuario pide acceso y los administradores reciben un aviso. Se acepta desde un enlace del correo y el aceptado recibe otro aviso. Incluye las altas con OAuth. |
| Datos privados por usuario | Filas que solo ve y toca su dueño, sin pasar por una Function. |
| Acciones arbitradas | Datos compartidos entre usuarios, o con reglas que el cliente no debe poder saltarse. |
| Borrado de cuenta | El usuario borra su cuenta y todo lo suyo (RGPD, art. 17), anonimizando lo que comparte con otros. |

## Requisitos

- Appwrite **1.8 o posterior**: la skill usa la API de TablesDB (tablas y filas). En versiones anteriores se traducen los nombres; `SKILL.md` explica cómo.
- La [CLI de Appwrite](https://appwrite.io/docs/tooling/command-line/installation), con el proyecto declarado en `appwrite.config.json` (o `appwrite.json`).
- Functions en Node.js con `node-appwrite`. Los tests usan `node --test`, sin dependencias extra.

## Instalación

Con [`skills`](https://www.npmjs.com/package/skills), desde la carpeta del proyecto:

```bash
npx skills add RubenCiveira/appwrite-skills
```

Para instalarla en todos tus proyectos, añade `-g`. Para actualizarla después: `npx skills update`.

### A mano

Claude Code busca las skills en `~/.claude/skills/` (para todos tus proyectos) o en `.claude/skills/` dentro de un proyecto. La carpeta de la skill es `appwrite-comportamientos/`, no la raíz de este repositorio.

Para tenerla en todos tus proyectos y actualizarla con `git pull`:

```bash
git clone https://github.com/RubenCiveira/appwrite-skills.git appwrite-skill
ln -s "$PWD/appwrite-skill/appwrite-comportamientos" ~/.claude/skills/appwrite-comportamientos
```

Para un solo proyecto, copia la carpeta:

```bash
cp -r appwrite-skill/appwrite-comportamientos <tu-proyecto>/.claude/skills/
```

## Uso

No hace falta invocarla. Claude la carga cuando el trabajo encaja: añadir o cambiar una Function de Appwrite, decidir permisos, montar un flujo entre frontend y backend, o pedir alguno de los comportamientos del catálogo. También se puede pedir por su nombre:

> Usa la skill appwrite-comportamientos para añadir aceptación manual de usuarios.

Antes de implementar, Claude explora el proyecto: el fichero de configuración, la base de datos, las labels que ya existen y las versiones del servidor y de la CLI. Las decisiones de producto, como los nombres de las labels o quién administra, las pregunta en lugar de suponerlas. El trabajo no se da por terminado con desplegar: hace falta una ejecución real en `completed` y su efecto comprobado.

## Estructura

```
appwrite-comportamientos/
  SKILL.md                         punto de entrada: núcleo, catálogo y cómo aplicarlo
  references/
    funciones.md                   anatomía de una Function
    permisos.md                    patrones de permisos de tablas, buckets y Functions
    publicar-y-verificar.md        publicar con la CLI, sus trampas, y qué es «verificado»
    comportamientos/               una ficha por comportamiento del catálogo
  assets/
    funcion-esqueleto/             punto de partida de una Function nueva, con tests
    referencia/                    implementaciones probadas para adaptar
      functions/                   send-email, request-access, accept-user, delete-account
      frontend-react/              estado de acceso, pantallas de espera, página #aceptar
      config/                      fragmentos de appwrite.config.json con <<RELLENAR: …>>
```

## Contribuir

Si en un proyecto resuelves algo que otros podrían reutilizar (invitaciones, cuotas, auditoría, tareas programadas…), añade una ficha en `references/comportamientos/` con las secciones **Problema, Piezas, Decisiones, Flujo, Trampas y Verificar**, y súmala a la tabla del catálogo de `SKILL.md`. Describe el contrato, no el código de un proyecto: los nombres de tablas, labels y textos son ejemplos.

Las **Trampas** son lo más valioso de cada ficha: lo que falló la primera vez y cómo se detecta.

## Licencia

[Apache License 2.0](LICENSE).
