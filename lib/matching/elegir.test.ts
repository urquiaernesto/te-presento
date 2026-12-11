import { describe, expect, it } from "vitest";
import { elegirCoincidencia } from "./elegir";
import type { ClienteModelo, ParticipanteSeleccion } from "./tipos";

const COBROS = "11111111-1111-4111-8111-111111111111";
const FACTURAS = "22222222-2222-4222-8222-222222222222";

const participantes: ParticipanteSeleccion[] = [
  { id: COBROS, oferta: "Automatizo cobros para pymes", necesidad: "Conseguir un diseñador para mi web" },
  { id: FACTURAS, oferta: "Doy clases de guitarra", necesidad: "Pierdo los viernes persiguiendo facturas" },
  { id: "33333333-3333-4333-8333-333333333333", oferta: "Fotografía de producto", necesidad: "Mentoría en ventas B2B" },
  { id: "44444444-4444-4444-8444-444444444444", oferta: "Traducción al inglés", necesidad: "Un local para eventos" },
  { id: "55555555-5555-4555-8555-555555555555", oferta: "Reparo bicicletas", necesidad: "Aprender a usar Excel" },
];

/** Modelo falso que responde siempre lo mismo y guarda lo que recibió. */
function modeloQueResponde(respuesta: string) {
  const recibido: { system: string; prompt: string }[] = [];
  const modelo: ClienteModelo = {
    async completar(entrada) {
      recibido.push(entrada);
      return respuesta;
    },
  };
  return { modelo, recibido };
}

const respuesta = (o: Record<string, unknown>) => JSON.stringify(o);

describe("elegirCoincidencia", () => {
  it("acepta una coincidencia válida: quien ofrece, quien necesita y el motivo", async () => {
    const { modelo } = modeloQueResponde(
      respuesta({
        resultado: "coincidencia",
        oferta_de: COBROS,
        necesidad_de: FACTURAS,
        motivo: "Su automatización de cobros puede ahorrarte los viernes que hoy perdés persiguiendo facturas.",
      }),
    );

    const r = await elegirCoincidencia(participantes, modelo);

    expect(r).toEqual({
      type: "match",
      a: COBROS,
      b: FACTURAS,
      reason: "Su automatización de cobros puede ahorrarte los viernes que hoy perdés persiguiendo facturas.",
    });
  });

  it("solo envía al modelo identificadores internos, ofertas y necesidades", async () => {
    // Aunque quien llama pase filas completas, nombre y ubicación no salen hacia el modelo.
    const filasCompletas = participantes.map((p, i) => ({
      ...p,
      nombre: `Persona${i}Secreta`,
      ubicacion: `Mesa${i}Escondida`,
    }));
    const { modelo, recibido } = modeloQueResponde(respuesta({ resultado: "sin_coincidencia" }));

    await elegirCoincidencia(filasCompletas, modelo);

    expect(recibido).toHaveLength(1);
    const enviado = recibido[0].system + "\n" + recibido[0].prompt;
    for (const p of participantes) {
      expect(enviado).toContain(p.id);
      expect(enviado).toContain(p.oferta);
      expect(enviado).toContain(p.necesidad);
    }
    expect(enviado).not.toMatch(/Secreta|Escondida|nombre|ubicaci/i);
  });

  it("devuelve no_match cuando el modelo no encuentra una coincidencia", async () => {
    const { modelo } = modeloQueResponde(
      respuesta({ resultado: "sin_coincidencia", oferta_de: null, necesidad_de: null, motivo: null }),
    );

    expect(await elegirCoincidencia(participantes, modelo)).toEqual({ type: "no_match" });
  });

  it("clasifica una falla del proveedor como error recuperable 'provider' sin lanzar", async () => {
    const modelo: ClienteModelo = {
      async completar() {
        throw new Error("529 overloaded");
      },
    };

    const r = await elegirCoincidencia(participantes, modelo);

    expect(r).toMatchObject({ type: "error", kind: "provider" });
    expect(r.type === "error" && r.message).toContain("529 overloaded");
  });

  const coincidencia = (cambios: Record<string, unknown>) =>
    respuesta({
      resultado: "coincidencia",
      oferta_de: COBROS,
      necesidad_de: FACTURAS,
      motivo: "Su automatización de cobros resuelve las facturas que perseguís.",
      ...cambios,
    });

  it.each([
    ["texto que no es JSON", "Creo que COBROS y FACTURAS deberían hablar."],
    ["JSON sin resultado reconocible", respuesta({ resultado: "quizas" })],
    ["un id que no está en la ronda", coincidencia({ necesidad_de: "99999999-9999-4999-8999-999999999999" })],
    ["el mismo id en los dos lados", coincidencia({ necesidad_de: COBROS })],
    ["un id ausente", coincidencia({ oferta_de: null })],
    ["un motivo vacío", coincidencia({ motivo: "   " })],
    ["un motivo ausente", coincidencia({ motivo: null })],
  ])("clasifica como error 'invalid' una respuesta con %s", async (_caso, texto) => {
    const { modelo } = modeloQueResponde(texto);

    const r = await elegirCoincidencia(participantes, modelo);

    expect(r).toMatchObject({ type: "error", kind: "invalid" });
    expect(r.type === "error" && r.message.length).toBeGreaterThan(0);
  });

  it("recorta los espacios del motivo", async () => {
    const { modelo } = modeloQueResponde(coincidencia({ motivo: "  Su oferta resuelve tu necesidad.\n" }));

    expect(await elegirCoincidencia(participantes, modelo)).toMatchObject({ reason: "Su oferta resuelve tu necesidad." });
  });
});
