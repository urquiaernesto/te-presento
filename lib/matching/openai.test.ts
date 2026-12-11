import { afterEach, describe, expect, it, vi } from "vitest";
import { elegirCoincidencia } from "./elegir";
import { crearClienteOpenAI } from "./openai";

/** fetch falso: guarda lo enviado y responde como la API de Responses. */
function fetchFalso(respuesta: { status?: number; cuerpo: unknown }) {
  const enviados: { url: string; headers: Headers; cuerpo: Record<string, unknown> }[] = [];
  const fetch = async (url: RequestInfo | URL, init?: RequestInit) => {
    enviados.push({ url: String(url), headers: new Headers(init?.headers), cuerpo: JSON.parse(String(init?.body)) });
    return new Response(JSON.stringify(respuesta.cuerpo), {
      status: respuesta.status ?? 200,
      headers: { "content-type": "application/json" },
    });
  };
  return { fetch: fetch as typeof globalThis.fetch, enviados };
}

const respuesta = (texto: string) => ({
  id: "resp_1",
  object: "response",
  status: "completed",
  output: [
    { type: "reasoning", id: "rs_1", summary: [] },
    { type: "message", id: "msg_1", role: "assistant", content: [{ type: "output_text", text: texto, annotations: [] }] },
  ],
});

describe("crearClienteOpenAI", () => {
  it("pide a la API de Responses una salida con esquema JSON estricto y devuelve su texto", async () => {
    const { fetch, enviados } = fetchFalso({ cuerpo: respuesta('{"resultado":"sin_coincidencia"}') });
    const cliente = crearClienteOpenAI({ apiKey: "clave-de-prueba", fetch });

    const texto = await cliente.completar({ system: "instrucciones", prompt: "participantes" });

    expect(texto).toBe('{"resultado":"sin_coincidencia"}');
    expect(enviados).toHaveLength(1);
    expect(enviados[0].url).toBe("https://api.openai.com/v1/responses");
    expect(enviados[0].headers.get("authorization")).toBe("Bearer clave-de-prueba");
    expect(enviados[0].cuerpo).toMatchObject({
      model: "gpt-6-luna",
      instructions: "instrucciones",
      input: "participantes",
      store: false,
      text: { format: { type: "json_schema", strict: true, schema: { type: "object" } } },
    });
  });

  it("OPENAI_MODEL elige otro modelo", async () => {
    vi.stubEnv("OPENAI_MODEL", "gpt-5.4-mini");
    const { fetch, enviados } = fetchFalso({ cuerpo: respuesta("{}") });

    await crearClienteOpenAI({ apiKey: "clave-de-prueba", fetch }).completar({ system: "s", prompt: "p" });

    expect(enviados[0].cuerpo.model).toBe("gpt-5.4-mini");
  });

  it("un error HTTP del proveedor llega al matcher como error 'provider'", async () => {
    const { fetch } = fetchFalso({
      status: 400,
      cuerpo: { error: { type: "invalid_request_error", message: "mal pedido" } },
    });

    const r = await elegirCoincidencia([], crearClienteOpenAI({ apiKey: "clave-de-prueba", fetch }));

    expect(r).toMatchObject({ type: "error", kind: "provider" });
    expect(r.type === "error" && r.message).toContain("mal pedido");
  });

  it("una respuesta incompleta se trata como falla del proveedor", async () => {
    const { fetch } = fetchFalso({
      cuerpo: { ...respuesta('{"resultado":"coinc'), status: "incomplete", incomplete_details: { reason: "max_output_tokens" } },
    });

    const r = await elegirCoincidencia([], crearClienteOpenAI({ apiKey: "clave-de-prueba", fetch }));

    expect(r).toMatchObject({ type: "error", kind: "provider" });
  });

  it("un rechazo del modelo se trata como falla del proveedor", async () => {
    const { fetch } = fetchFalso({
      cuerpo: {
        status: "completed",
        output: [{ type: "message", role: "assistant", content: [{ type: "refusal", refusal: "No puedo ayudar con eso." }] }],
      },
    });

    const r = await elegirCoincidencia([], crearClienteOpenAI({ apiKey: "clave-de-prueba", fetch }));

    expect(r).toMatchObject({ type: "error", kind: "provider" });
  });

  it("sin clave no lanza al crearse ni consulta la red: la falla aparece como error 'provider'", async () => {
    vi.stubEnv("OPENAI_API_KEY", "");
    const { fetch, enviados } = fetchFalso({ cuerpo: respuesta("{}") });

    const r = await elegirCoincidencia([], crearClienteOpenAI({ fetch }));

    expect(r).toMatchObject({ type: "error", kind: "provider" });
    expect(enviados).toHaveLength(0);
  });

  it("si el proveedor no contesta a tiempo, corta la consulta y da error 'provider'", async () => {
    let abortada = false;
    const colgado = ((_url: RequestInfo | URL, init?: RequestInit) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => {
          abortada = true;
          reject(init.signal?.reason);
        });
      })) as typeof globalThis.fetch;

    const r = await elegirCoincidencia([], crearClienteOpenAI({ apiKey: "clave-de-prueba", fetch: colgado, timeoutMs: 50 }));

    expect(r).toMatchObject({ type: "error", kind: "provider" });
    expect(abortada).toBe(true);
  });
});

afterEach(() => {
  vi.unstubAllEnvs();
});
