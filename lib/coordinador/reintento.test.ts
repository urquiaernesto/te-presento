import type { PGlite } from "@electric-sql/pglite";
import { describe, expect, it } from "vitest";
import { prepararRonda } from "@/lib/matching/ronda-de-prueba";
import { crearDbPrueba } from "@/test/db";

/** Simula una selección que arrancó hace `segundos` y nunca terminó (función cortada a mitad). */
async function seleccionandoDesde(pg: PGlite, ronda: string, segundos: number) {
  await pg.query("update rondas set estado = 'seleccionando', actualizada_en = now() - make_interval(secs => $2) where id = $1", [ronda, segundos]);
}

const estado = async (pg: PGlite, ronda: string) =>
  (await pg.query<{ estado: string }>("select estado from rondas where id = $1", [ronda])).rows[0].estado;

describe("reservar_reintento con una selección colgada", () => {
  it("toma una ronda que lleva demasiado tiempo en 'seleccionando', y solo una vez", async () => {
    const { db, pg } = await crearDbPrueba();
    const { ronda } = await prepararRonda(pg);
    await seleccionandoDesde(pg, ronda, 10 * 60);

    const primero = await db.rpc("reservar_reintento", { p_ronda_id: ronda });
    const segundo = await db.rpc("reservar_reintento", { p_ronda_id: ronda });

    expect([primero, segundo]).toEqual([true, false]);
    expect(await estado(pg, ronda)).toBe("seleccionando");
  });

  it("no toma una selección que todavía puede estar corriendo", async () => {
    const { db, pg } = await crearDbPrueba();
    const { ronda } = await prepararRonda(pg);
    await seleccionandoDesde(pg, ronda, 30);

    expect(await db.rpc("reservar_reintento", { p_ronda_id: ronda })).toBe(false);
  });
});
