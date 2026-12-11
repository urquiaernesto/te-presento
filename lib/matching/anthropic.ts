import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { ESQUEMA_RESPUESTA } from "./prompt";
import type { ClienteModelo } from "./tipos";

export const MODELO_CLAUDE = "claude-sonnet-5-5";

/**
 * Dueño #3. Cliente de producción con @anthropic-ai/sdk y ANTHROPIC_API_KEY (solo servidor).
 * Pide salida estructurada con ESQUEMA_RESPUESTA. Lanza (=> error 'provider') ante fallas HTTP,
 * falta de clave, rechazo o respuesta cortada. `opciones.fetch` existe solo para pruebas sin red.
 * El SDK se crea al consultar, no al construir: así crearlo sin clave nunca rompe a quien llama.
 */
export function crearClienteAnthropic(
  apiKey = process.env.ANTHROPIC_API_KEY,
  opciones: { fetch?: typeof globalThis.fetch } = {},
): ClienteModelo {
  return {
    async completar({ system, prompt }) {
      if (!apiKey) throw new Error("falta ANTHROPIC_API_KEY");
      const sdk = new Anthropic({ apiKey, fetch: opciones.fetch, timeout: 60_000, maxRetries: 1 });
      const mensaje = await sdk.beta.messages.create({
        model: MODELO_CLAUDE,
        // Pensamiento adaptativo (por defecto) consume de max_tokens: margen amplio para no cortar el JSON.
        max_tokens: 8000,
        system,
        messages: [{ role: "user", content: prompt }],
        output_config: { effort: "medium", format: { type: "json_schema", schema: ESQUEMA_RESPUESTA } },
        // Si un clasificador de seguridad rechaza, el servidor reintenta con el modelo de respaldo.
        betas: ["server-side-fallback-2026-07-01"],
        fallbacks: "default",
      });
      if (mensaje.stop_reason !== "end_turn") {
        throw new Error(`respuesta incompleta del modelo (stop_reason=${mensaje.stop_reason})`);
      }
      return mensaje.content.flatMap((b) => (b.type === "text" ? [b.text] : [])).join("");
    },
  };
}
