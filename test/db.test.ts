import { describe, expect, it } from "vitest";
import { crearDbPrueba } from "./db";

describe("crearDbPrueba", () => {
  it("aplica las migraciones y deja una ronda inicial en espera", async () => {
    const { db } = await crearDbPrueba();
    const crudo = await db.rpc<{ ronda: { estado: string; inscritos: number; cupo: number }; participante: null }>(
      "leer_estado",
      { p_token: "sin-sesion" },
    );
    expect(crudo.ronda).toMatchObject({ estado: "esperando", inscritos: 0, cupo: 5 });
    expect(crudo.participante).toBeNull();
  });
});

describe("crearDbPglite", () => {
  it("pasa objetos como jsonb con argumentos con nombre", async () => {
    const { db, pg } = await crearDbPrueba();
    await pg.exec("create function eco(p_valor jsonb, p_texto text) returns jsonb language sql as $$ select p_valor || jsonb_build_object('t', p_texto) $$");
    const r = await db.rpc("eco", { p_valor: { type: "no_match" }, p_texto: "hola" });
    expect(r).toEqual({ type: "no_match", t: "hola" });
  });
});
