import type { PGlite } from "@electric-sql/pglite";
import { describe, expect, it } from "vitest";
import { crearDbPrueba } from "@/test/db";
import { PERSONAS, prepararRonda } from "./ronda-de-prueba";

describe("datos_seleccion", () => {
  it("entrega el estado y solo id, oferta y necesidad de cada inscrito", async () => {
    const { db, pg } = await crearDbPrueba();
    const { ronda, ids } = await prepararRonda(pg);

    const datos = await db.rpc<{ estado: string; participantes: Record<string, unknown>[] }>("datos_seleccion", {
      p_ronda_id: ronda,
    });

    expect(datos.estado).toBe("seleccionando");
    expect(datos.participantes).toHaveLength(5);
    for (const p of datos.participantes) expect(Object.keys(p).sort()).toEqual(["id", "necesidad", "oferta"]);
    expect(datos.participantes.map((p) => p.id).sort()).toEqual([...ids].sort());
    expect(datos.participantes).toContainEqual({ id: ids[1], oferta: PERSONAS[1].oferta, necesidad: PERSONAS[1].necesidad });
  });
});

describe("guardar_seleccion", () => {
  it("con una coincidencia crea la propuesta y pasa la ronda a 'propuesta'", async () => {
    const { db, pg } = await crearDbPrueba();
    const { ronda, ids } = await prepararRonda(pg);

    const r = await db.rpc("guardar_seleccion", {
      p_ronda_id: ronda,
      p_resultado: { type: "match", a: ids[0], b: ids[1], reason: "Sus cobros automáticos te liberan los viernes." },
    });

    expect(r).toEqual({ aplicado: true, estado: "propuesta" });
    const crudo = await db.rpc<{ ronda: { estado: string }; propuesta: unknown }>("leer_estado", { p_token: "token-1" });
    expect(crudo.ronda.estado).toBe("propuesta");
    expect(crudo.propuesta).toEqual({
      participante_a: ids[0],
      participante_b: ids[1],
      motivo: "Sus cobros automáticos te liberan los viernes.",
      decisiones: {},
    });
  });

  it("sin coincidencia cierra la ronda en 'sin_coincidencia' sin propuesta", async () => {
    const { db, pg } = await crearDbPrueba();
    const { ronda } = await prepararRonda(pg);

    const r = await db.rpc("guardar_seleccion", { p_ronda_id: ronda, p_resultado: { type: "no_match" } });

    expect(r).toEqual({ aplicado: true, estado: "sin_coincidencia" });
    const crudo = await db.rpc<{ ronda: { estado: string }; propuesta: unknown }>("leer_estado", { p_token: "token-0" });
    expect(crudo.ronda.estado).toBe("sin_coincidencia");
    expect(crudo.propuesta).toBeNull();
  });

  it.each(["provider", "invalid"] as const)(
    "un error '%s' deja la ronda en 'error_seleccion', distinguible de sin coincidencia",
    async (kind) => {
      const { db, pg } = await crearDbPrueba();
      const { ronda } = await prepararRonda(pg);

      const r = await db.rpc("guardar_seleccion", {
        p_ronda_id: ronda,
        p_resultado: { type: "error", kind, message: "detalle del fallo" },
      });

      expect(r).toEqual({ aplicado: true, estado: "error_seleccion" });
      expect(await errorDeRonda(pg, ronda)).toEqual({ error_tipo: kind, error_detalle: "detalle del fallo" });
    },
  );

  it.each([
    ["ids iguales", (ids: string[]) => ({ a: ids[0], b: ids[0] })],
    ["un id de otra ronda", () => ({ a: "99999999-9999-4999-8999-999999999999" })],
    ["un id que no es uuid", () => ({ b: "P1" })],
    ["un motivo vacío", () => ({ reason: "  " })],
  ])("una coincidencia con %s se guarda como error 'invalid'", async (_caso, cambios) => {
    const { db, pg } = await crearDbPrueba();
    const { ronda, ids } = await prepararRonda(pg);

    const r = await db.rpc("guardar_seleccion", {
      p_ronda_id: ronda,
      p_resultado: { type: "match", a: ids[0], b: ids[1], reason: "Motivo concreto.", ...cambios(ids) },
    });

    expect(r).toEqual({ aplicado: true, estado: "error_seleccion" });
    expect(await errorDeRonda(pg, ronda)).toMatchObject({ error_tipo: "invalid" });
    const crudo = await db.rpc<{ propuesta: unknown }>("leer_estado", { p_token: "token-0" });
    expect(crudo.propuesta).toBeNull();
  });

  it.each(["esperando", "propuesta", "sin_coincidencia", "error_seleccion"])(
    "no aplica nada si la ronda está en '%s'",
    async (estado) => {
      const { db, pg } = await crearDbPrueba();
      const { ronda } = await prepararRonda(pg, estado);

      const r = await db.rpc("guardar_seleccion", { p_ronda_id: ronda, p_resultado: { type: "no_match" } });

      expect(r).toEqual({ aplicado: false, estado });
    },
  );

  it("una segunda selección sobre la misma ronda no cambia la primera", async () => {
    const { db, pg } = await crearDbPrueba();
    const { ronda, ids } = await prepararRonda(pg);
    await db.rpc("guardar_seleccion", {
      p_ronda_id: ronda,
      p_resultado: { type: "match", a: ids[0], b: ids[1], reason: "Primera." },
    });

    const r = await db.rpc("guardar_seleccion", {
      p_ronda_id: ronda,
      p_resultado: { type: "match", a: ids[2], b: ids[3], reason: "Segunda." },
    });

    expect(r).toEqual({ aplicado: false, estado: "propuesta" });
    const crudo = await db.rpc<{ propuesta: { motivo: string } }>("leer_estado", { p_token: "token-0" });
    expect(crudo.propuesta.motivo).toBe("Primera.");
  });
});

/** error_tipo/error_detalle no tienen lectura pública: se leen de la tabla. */
async function errorDeRonda(pg: PGlite, ronda: string) {
  const r = await pg.query<{ error_tipo: string | null; error_detalle: string | null }>(
    "select error_tipo, error_detalle from rondas where id = $1",
    [ronda],
  );
  return r.rows[0];
}

describe("reservar_reintento", () => {
  it("devuelve una ronda con error a 'seleccionando' y solo el primero obtiene true", async () => {
    const { db, pg } = await crearDbPrueba();
    const { ronda } = await prepararRonda(pg);
    await db.rpc("guardar_seleccion", {
      p_ronda_id: ronda,
      p_resultado: { type: "error", kind: "provider", message: "timeout" },
    });

    const primero = await db.rpc("reservar_reintento", { p_ronda_id: ronda });
    const segundo = await db.rpc("reservar_reintento", { p_ronda_id: ronda });

    expect([primero, segundo]).toEqual([true, false]);
    const datos = await db.rpc<{ estado: string; participantes: unknown[] }>("datos_seleccion", { p_ronda_id: ronda });
    expect(datos.estado).toBe("seleccionando");
    expect(datos.participantes).toHaveLength(5); // las inscripciones se conservan
  });

  it.each(["esperando", "seleccionando", "propuesta", "sin_coincidencia"])(
    "no reserva nada si la ronda está en '%s'",
    async (estado) => {
      const { db, pg } = await crearDbPrueba();
      const { ronda } = await prepararRonda(pg, estado);

      expect(await db.rpc("reservar_reintento", { p_ronda_id: ronda })).toBe(false);
      const datos = await db.rpc<{ estado: string }>("datos_seleccion", { p_ronda_id: ronda });
      expect(datos.estado).toBe(estado);
    },
  );
});
