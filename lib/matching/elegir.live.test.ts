import { describe, expect, it } from "vitest";
import { crearClienteOpenAI } from "./openai";
import { elegirCoincidencia } from "./elegir";
import type { ParticipanteSeleccion } from "./tipos";

/**
 * Prueba con el modelo real (cuesta dinero y depende de la red). Solo corre con OPENAI_API_KEY (modelo: OPENAI_MODEL o gpt-6-luna):
 *   OPENAI_API_KEY=... npx vitest run lib/matching/elegir.live.test.ts
 */
describe.skipIf(!process.env.OPENAI_API_KEY)("elegirCoincidencia con OpenAI (en vivo)", () => {
  const modelo = crearClienteOpenAI();

  it("une «automatizo cobros para pymes» con «pierdo los viernes persiguiendo facturas»", async () => {
    const participantes: ParticipanteSeleccion[] = [
      { id: "a1b2c3d4-0000-4000-8000-000000000001", oferta: "Clases de cerámica para principiantes", necesidad: "Un lugar donde guardar mis bicicletas" },
      { id: "a1b2c3d4-0000-4000-8000-000000000002", oferta: "Automatizo cobros para pymes", necesidad: "Conocer a alguien que haga ilustración infantil" },
      { id: "a1b2c3d4-0000-4000-8000-000000000003", oferta: "Recetas veganas para eventos", necesidad: "Aprender a tocar el ukelele" },
      { id: "a1b2c3d4-0000-4000-8000-000000000004", oferta: "Tengo una pequeña distribuidora y conozco el sector", necesidad: "Pierdo los viernes persiguiendo facturas" },
      { id: "a1b2c3d4-0000-4000-8000-000000000005", oferta: "Guío caminatas a volcanes", necesidad: "Alguien que me enseñe fotografía nocturna" },
    ];

    const r = await elegirCoincidencia(participantes, modelo);

    expect(r).toMatchObject({
      type: "match",
      a: "a1b2c3d4-0000-4000-8000-000000000002",
      b: "a1b2c3d4-0000-4000-8000-000000000004",
    });
    console.info("motivo:", r.type === "match" && r.reason);
  }, 120_000);

  it("compartir un sector sin una oferta que resuelva una necesidad da sin coincidencia", async () => {
    const participantes: ParticipanteSeleccion[] = [
      { id: "b1b2c3d4-0000-4000-8000-000000000001", oferta: "Escribo un boletín con noticias de fintech", necesidad: "Un abogado experto en regulación de criptoactivos en Panamá" },
      { id: "b1b2c3d4-0000-4000-8000-000000000002", oferta: "Me encanta conversar sobre el futuro de los pagos digitales", necesidad: "Alguien que traduzca mi pitch al japonés" },
      { id: "b1b2c3d4-0000-4000-8000-000000000003", oferta: "Organizo un club de lectura sobre finanzas", necesidad: "Un fabricante de carcasas metálicas para cajeros automáticos" },
      { id: "b1b2c3d4-0000-4000-8000-000000000004", oferta: "Trabajé años vendiendo seguros de vida", necesidad: "Inversión semilla de medio millón de dólares" },
      { id: "b1b2c3d4-0000-4000-8000-000000000005", oferta: "Estudio economía y sigo de cerca la banca", necesidad: "Un diseñador industrial para una terminal de pago" },
    ];

    expect(await elegirCoincidencia(participantes, modelo)).toEqual({ type: "no_match" });
  }, 120_000);
});
