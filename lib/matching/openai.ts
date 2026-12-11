import "server-only";
import { ESQUEMA_RESPUESTA } from "./prompt";
import type { ClienteModelo } from "./tipos";

export const MODELO_OPENAI_POR_DEFECTO = "gpt-6-luna";

/**
 * Tope de una consulta al modelo. Queda muy por debajo del maxDuration (60 s) de las rutas que seleccionan, así
 * una selección lenta termina como error 'provider' en vez de quedar cortada (lib/coordinador/plazos.test.ts).
 */
export const TIMEOUT_MODELO_MS = 35_000;

export interface OpcionesOpenAI {
  apiKey?: string;
  /** Por defecto OPENAI_MODEL o MODELO_OPENAI_POR_DEFECTO. */
  modelo?: string;
  timeoutMs?: number;
  /** Solo para pruebas sin red. */
  fetch?: typeof globalThis.fetch;
}

/**
 * Cliente de producción: API de Responses de OpenAI con salida estructurada (json_schema estricto) y
 * OPENAI_API_KEY (solo servidor). Lanza (=> error 'provider') ante falta de clave, fallas HTTP, timeout,
 * rechazo o respuesta incompleta. Crearlo no consulta nada: sin clave nunca rompe a quien llama.
 */
export function crearClienteOpenAI(opciones: OpcionesOpenAI = {}): ClienteModelo {
  const apiKey = opciones.apiKey ?? process.env.OPENAI_API_KEY;
  const modelo = opciones.modelo ?? (process.env.OPENAI_MODEL || MODELO_OPENAI_POR_DEFECTO);
  const timeoutMs = opciones.timeoutMs ?? TIMEOUT_MODELO_MS;
  const fetch = opciones.fetch ?? globalThis.fetch;
  return {
    async completar({ system, prompt }) {
      if (!apiKey) throw new Error("falta OPENAI_API_KEY");
      const res = await fetch("https://api.openai.com/v1/responses", {
        method: "POST",
        headers: { authorization: `Bearer ${apiKey}`, "content-type": "application/json" },
        signal: AbortSignal.timeout(timeoutMs),
        body: JSON.stringify({
          model: modelo,
          instructions: system,
          input: prompt,
          store: false,
          text: { format: { type: "json_schema", name: "seleccion", strict: true, schema: ESQUEMA_RESPUESTA } },
        }),
      });
      const cuerpo = (await res.json().catch(() => ({}))) as RespuestaOpenAI;
      if (!res.ok) throw new Error(`OpenAI ${res.status}: ${cuerpo.error?.message ?? "sin detalle"}`);
      if (cuerpo.status !== "completed") {
        throw new Error(`respuesta incompleta del modelo (status=${cuerpo.status}, ${cuerpo.incomplete_details?.reason ?? cuerpo.error?.message ?? "sin detalle"})`);
      }
      return textoDeSalida(cuerpo);
    },
  };
}

interface RespuestaOpenAI {
  status?: string;
  error?: { message?: string } | null;
  incomplete_details?: { reason?: string } | null;
  output?: { type: string; content?: { type: string; text?: string; refusal?: string }[] }[];
}

function textoDeSalida(r: RespuestaOpenAI): string {
  const partes = (r.output ?? []).flatMap((item) => (item.type === "message" ? (item.content ?? []) : []));
  const rechazo = partes.find((c) => c.type === "refusal");
  if (rechazo) throw new Error(`el modelo rechazó la consulta: ${rechazo.refusal ?? ""}`);
  return partes.flatMap((c) => (c.type === "output_text" && c.text !== undefined ? [c.text] : [])).join("");
}
