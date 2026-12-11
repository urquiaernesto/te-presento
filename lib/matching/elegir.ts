import { armarPrompt, SYSTEM_SELECCION } from "./prompt";
import type { ClienteModelo, ParticipanteSeleccion, ResultadoCoincidencia } from "./tipos";

/**
 * Dueño #3. Función pura respecto a la base: nunca lanza; convierte fallos en { type: "error" }.
 * Valida que a/b sean distintos y estén en `participantes`, y que reason no esté vacío.
 */
export async function elegirCoincidencia(
  participantes: ParticipanteSeleccion[],
  modelo: ClienteModelo,
): Promise<ResultadoCoincidencia> {
  let texto: string;
  try {
    texto = await modelo.completar({ system: SYSTEM_SELECCION, prompt: armarPrompt(participantes) });
  } catch (e) {
    return { type: "error", kind: "provider", message: e instanceof Error ? e.message : String(e) };
  }
  return interpretar(texto, new Set(participantes.map((p) => p.id)));
}

function invalida(message: string): ResultadoCoincidencia {
  return { type: "error", kind: "invalid", message };
}

function interpretar(texto: string, ids: Set<string>): ResultadoCoincidencia {
  let r: unknown;
  try {
    r = JSON.parse(texto);
  } catch {
    return invalida(`respuesta no es JSON: ${texto.slice(0, 200)}`);
  }
  if (typeof r !== "object" || r === null) return invalida("respuesta no es un objeto");
  const { resultado, oferta_de: a, necesidad_de: b, motivo } = r as Record<string, unknown>;

  if (resultado === "sin_coincidencia") return { type: "no_match" };
  if (resultado !== "coincidencia") return invalida(`resultado desconocido: ${String(resultado)}`);

  if (typeof a !== "string" || !ids.has(a)) return invalida(`oferta_de no es de la ronda: ${String(a)}`);
  if (typeof b !== "string" || !ids.has(b)) return invalida(`necesidad_de no es de la ronda: ${String(b)}`);
  if (a === b) return invalida("oferta_de y necesidad_de son la misma persona");
  if (typeof motivo !== "string" || motivo.trim() === "") return invalida("motivo vacío");

  return { type: "match", a, b, reason: motivo.trim() };
}
