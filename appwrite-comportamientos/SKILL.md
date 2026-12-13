---
name: appwrite-comportamientos
description: Cómo implementar comportamientos de backend en un proyecto de Appwrite (Functions, tablas, permisos, eventos, Messaging) siguiendo unas convenciones comunes, más un catálogo de comportamientos ya resueltos — envío de correos con plantillas, aceptación manual de usuarios, datos privados por usuario, acciones arbitradas por una Function (datos compartidos entre usuarios) y borrado de cuenta RGPD. Úsala al añadir o cambiar una Function de Appwrite, al decidir permisos de tablas o buckets, al montar un flujo que cruce frontend y backend en Appwrite, o cuando se pida alguno de los comportamientos del catálogo. Incluye cómo añadir un comportamiento nuevo al catálogo.
---

# Comportamientos en Appwrite

Un **comportamiento** es una capacidad de la app que en Appwrite se reparte en varias piezas: tablas, permisos, eventos, una o varias Functions y estados del frontend. Esta skill no impone código: trae implementaciones de referencia para adaptar. Fija **cómo se construye cualquier comportamiento** (el núcleo) y describe **los que ya están resueltos** (el catálogo), como contratos que se implementan en cada proyecto con sus propios nombres.

Usa la API de **TablesDB** (bases de datos, tablas, filas), la de Appwrite 1.8 en adelante. En un servidor anterior, con colecciones y documentos, se traducen los nombres: `rowSecurity` → `documentSecurity`, `rows.*` → `documents.*`.

## Núcleo: léelo siempre

- [references/funciones.md](references/funciones.md): anatomía de una Function. De dónde salen la identidad y la clave, cómo se separa la lógica pura, el formato de errores y los tests.
- [references/permisos.md](references/permisos.md): los cinco patrones de permisos y cómo elegir entre ellos.
- [references/publicar-y-verificar.md](references/publicar-y-verificar.md): la configuración declarativa, cómo se publica pieza a pieza y qué cuenta como verificado. Incluye las trampas de la CLI y del servidor.

`assets/funcion-esqueleto/` es el punto de partida de una Function nueva, con la estructura del núcleo ya puesta.

`assets/referencia/` trae implementaciones probadas de los comportamientos del catálogo: Functions con sus tests, un frontend en React y fragmentos de `appwrite.config.json` con marcas `<<RELLENAR: …>>`. Léete su [README](assets/referencia/README.md) antes de copiar nada: son para adaptar a los nombres y al frontend del proyecto, no para pegar tal cual.

## Catálogo

| Comportamiento | Resuelve | Depende de |
| -------------- | -------- | ---------- |
| [correos](references/comportamientos/correos.md) | Mandar correos desde el servidor con plantillas versionadas junto a la Function | — |
| [aceptación](references/comportamientos/aceptacion.md) | Solo entran usuarios aceptados a mano: petición, aviso a administradores, aceptar desde el correo, aviso al aceptado | correos |
| [datos privados](references/comportamientos/datos-privados.md) | Filas que solo ve y toca su dueño | — |
| [acciones arbitradas](references/comportamientos/acciones-arbitradas.md) | Datos compartidos entre usuarios, o con reglas que el cliente no debe poder saltarse | — |
| [borrado de cuenta](references/comportamientos/borrado-cuenta.md) | El usuario borra su cuenta y todo lo suyo (RGPD art. 17) | — |

## Cómo aplicar un comportamiento

1. **Explora el proyecto.** Localiza:
   - el fichero de configuración (`appwrite.config.json` o `appwrite.json`) y la carpeta de Functions;
   - el ID de la base de datos;
   - el cliente web de Appwrite;
   - las labels que ya existan.

   Comprueba también la versión del servidor (`curl -s <endpoint>/health/version`) y la de la CLI (`appwrite -v`).
2. **Lee el núcleo y la ficha del comportamiento.** La ficha dice qué piezas lleva y qué hay que decidir. Las decisiones que dependan del producto (nombres de labels, quién administra, textos que ve el usuario) se preguntan, no se suponen.
3. **Reutiliza lo que el proyecto ya tenga.** Si ya hay una Function en el mismo evento, o una tabla que hace lo mismo, se amplía o se sustituye. Duplicarla da, por ejemplo, dos correos por evento.
4. **Implementa con los nombres y el estilo del proyecto**, siguiendo [funciones.md](references/funciones.md). Si el comportamiento tiene implementación de referencia, parte de ella y de su fragmento de configuración, y no dejes ningún `<<RELLENAR` sin sustituir.
5. **Publica y verifica** según [publicar-y-verificar.md](references/publicar-y-verificar.md). Que la Function esté desplegada no es estar hecho. Está hecho cuando una ejecución real llega a `completed` y se ve el efecto: la fila escrita, el mensaje en `sent`.
6. **Documenta** en el README o CLAUDE.md del proyecto qué piezas forman el comportamiento y cómo se opera (labels a mano, tareas del administrador).

## Añadir un comportamiento al catálogo

Cuando en un proyecto se resuelva algo que otro proyecto podría querer, por ejemplo invitaciones, cuotas, auditoría o notificaciones programadas, crea `references/comportamientos/<nombre>.md` con estas secciones:

- **Problema**: qué resuelve, en una o dos frases.
- **Piezas**: tablas (columnas clave), eventos, Functions (entrada, scopes, `execute`), permisos y frontend.
- **Decisiones**: lo que cambia entre proyectos y hay que preguntar.
- **Flujo**: la secuencia, si hay varias piezas que se encadenan.
- **Trampas**: lo que salió mal la primera vez.
- **Verificar**: cómo comprobarlo de punta a punta sin tocar datos ni usuarios reales.

Añádelo después a la tabla del catálogo. Describe el contrato, no el código de un proyecto concreto: nombres de tablas, labels y textos son ejemplos.
