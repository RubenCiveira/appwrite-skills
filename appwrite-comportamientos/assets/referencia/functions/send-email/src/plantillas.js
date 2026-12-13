// Plantillas de correo: un fichero por plantilla en ../templates/<nombre>.html.
//
// Formato: una cabecera entre líneas `---` con `asunto: …`, y debajo el cuerpo
// HTML. Asunto y cuerpo admiten `{{variable}}`; los valores se escapan como
// HTML en el cuerpo (no en el asunto, que es texto plano). Una variable que no
// llega es un error, no un hueco en blanco: un correo con «Hola ,» es peor que
// no mandarlo.
//
// Sin E/S salvo `cargarPlantilla`, para poder probarlo con `node --test`.

import { readFile } from "node:fs/promises";
import { ErrorDeUso } from "./logica.js";

const DIR_PLANTILLAS = new URL("../templates/", import.meta.url);
const NOMBRE_VALIDO = /^[a-z0-9][a-z0-9-]*$/;
const VARIABLE = /\{\{\s*([A-Za-z_][A-Za-z0-9_]*)\s*\}\}/g;

export async function cargarPlantilla(nombre) {
  if (!NOMBRE_VALIDO.test(String(nombre || ""))) throw new ErrorDeUso("plantilla", `Plantilla no válida: ${nombre}`);
  let fuente;
  try {
    fuente = await readFile(new URL(`${nombre}.html`, DIR_PLANTILLAS), "utf8");
  } catch (err) {
    if (err.code === "ENOENT") throw new ErrorDeUso("plantilla", `No existe la plantilla: ${nombre}`);
    throw err;
  }
  return parsearPlantilla(fuente, nombre);
}

export function parsearPlantilla(fuente, nombre = "plantilla") {
  const partes = /^---\r?\n([\s\S]*?)\r?\n---\r?\n([\s\S]*)$/.exec(fuente);
  if (!partes) throw new Error(`${nombre}: falta la cabecera --- asunto: … ---`);
  const cabecera = {};
  for (const linea of partes[1].split(/\r?\n/)) {
    const m = /^\s*([A-Za-z_]+)\s*:\s*(.*)$/.exec(linea);
    if (m) cabecera[m[1]] = m[2].trim();
  }
  if (!cabecera.asunto) throw new Error(`${nombre}: la cabecera no trae asunto`);
  return { asunto: cabecera.asunto, cuerpo: partes[2].trim() };
}

export function rellenarPlantilla({ asunto, cuerpo }, variables = {}) {
  return {
    asunto: sustituir(asunto, variables, (v) => v),
    cuerpo: sustituir(cuerpo, variables, escaparHtml),
  };
}

function sustituir(texto, variables, escapar) {
  return texto.replace(VARIABLE, (_, clave) => {
    const valor = variables[clave];
    if (valor === undefined || valor === null) throw new ErrorDeUso("variable", `Falta la variable {{${clave}}}`);
    return escapar(String(valor));
  });
}

export function escaparHtml(texto) {
  return texto
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

