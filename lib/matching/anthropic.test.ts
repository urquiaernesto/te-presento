import { describe, expect, it } from "vitest";
import { crearClienteAnthropic, MODELO_CLAUDE } from "./anthropic";
import { elegirCoincidencia } from "./elegir";

/** fetch falso: guarda el cuerpo enviado y responde como la API de Messages. */
function fetchFalso(respuesta: { status?: number; cuerpo: unknown }) {
  const enviados: Record<string, unknown>[] = [];
  const fetch = async (_url: RequestInfo | URL, init?: RequestInit) => {
    enviados.push(JSON.parse(String(init?.body)));
    return new Response(JSON.stringify(respuesta.cuerpo), {
      status: respuesta.status ?? 200,
      headers: { "content-type": "application/json" },
    });
  };
  return { fetch: fetch as typeof globalThis.fetch, enviados };
}

const mensaje = (texto: string, stop_reason = "end_turn") => ({
  id: "msg_1",
  type: "message",
  role: "assistant",
  model: MODELO_CLAUDE,
  content: [{ type: "text", text: texto }],
  stop_reason,
  stop_sequence: null,
  usage: { input_tokens: 10, output_tokens: 10 },
});

describe("crearClienteAnthropic", () => {
  it("pide a claude-sonnet-5-5 una salida con esquema JSON y devuelve su texto", async () => {
    const { fetch, enviados } = fetchFalso({ cuerpo: mensaje('{"resultado":"sin_coincidencia"}') });
    const cliente = crearClienteAnthropic("clave-de-prueba", { fetch });

    const texto = await cliente.completar({ system: "instrucciones", prompt: "participantes" });

    expect(texto).toBe('{"resultado":"sin_coincidencia"}');
    expect(enviados).toHaveLength(1);
    expect(enviados[0]).toMatchObject({
      model: "claude-sonnet-5-5",
      system: "instrucciones",
      messages: [{ role: "user", content: "participantes" }],
      output_config: { format: { type: "json_schema" } },
      fallbacks: "default", // un rechazo de clasificador se reintenta en el servidor
    });
    // El pensamiento adaptativo consume max_tokens: no puede quedar corto.
    expect(enviados[0].max_tokens).toBeGreaterThanOrEqual(8000);
  });

  it("un error HTTP del proveedor llega al matcher como error 'provider'", async () => {
    const { fetch } = fetchFalso({
      status: 400,
      cuerpo: { type: "error", error: { type: "invalid_request_error", message: "mal pedido" } },
    });

    const r = await elegirCoincidencia([], crearClienteAnthropic("clave-de-prueba", { fetch }));

    expect(r).toMatchObject({ type: "error", kind: "provider" });
  });

  it("una respuesta rechazada o cortada se trata como falla del proveedor", async () => {
    const { fetch } = fetchFalso({ cuerpo: mensaje('{"resultado":"coinc', "max_tokens") });

    const r = await elegirCoincidencia([], crearClienteAnthropic("clave-de-prueba", { fetch }));

    expect(r).toMatchObject({ type: "error", kind: "provider" });
  });

  it("sin clave no lanza al crearse: la falla aparece al consultar, como error 'provider'", async () => {
    const cliente = crearClienteAnthropic("");

    expect(await elegirCoincidencia([], cliente)).toMatchObject({ type: "error", kind: "provider" });
  });
});
