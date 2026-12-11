import type { ClienteModelo } from "./tipos";

export const MODELO_CLAUDE = "claude-sonnet-5-5";

/** Dueño #3. Cliente de producción con @anthropic-ai/sdk y ANTHROPIC_API_KEY (solo servidor). */
export function crearClienteAnthropic(apiKey = process.env.ANTHROPIC_API_KEY): ClienteModelo {
  void apiKey;
  throw new Error("not implemented: crearClienteAnthropic (#3)");
}
