import type { PGlite } from "@electric-sql/pglite";
import { describe, expect, it } from "vitest";
import { obtenerVista } from "@/lib/estado/obtener";
import { ejecutarSeleccion } from "@/lib/matching/ejecutar";
import { prepararRonda } from "@/lib/matching/ronda-de-prueba";
import type { ClienteModelo } from "@/lib/matching/tipos";
import { crearDbPrueba } from "@/test/db";
import { atenderNuevaRonda, atenderReintento } from "./operacion";

const TOKEN = "token-del-coordinador-de-prueba";
const BIEN = `Bearer ${TOKEN}`;

/** Modelo falso que cuenta consultas; `responder` devuelve el texto o lanza. */
function modeloFalso(responder: () => string) {
  let consultas = 0;
  const modelo: ClienteModelo = {
    async completar() {
      consultas++;
      return responder();
    },
  };
  return { modelo, consultas: () => consultas };
}
const caido = () => modeloFalso(() => { throw new Error("proveedor caído"); });
const coincidencia = (a: string, b: string) => () =>
  JSON.stringify({ resultado: "coincidencia", oferta_de: a, necesidad_de: b, motivo: "Su oferta resuelve tu necesidad." });

async function rondaConError() {
  const { db, pg } = await crearDbPrueba();
  const { ronda, ids } = await prepararRonda(pg);
  await ejecutarSeleccion(db, ronda, caido().modelo);
  return { db, pg, ronda, ids };
}

const estadoDe = async (pg: PGlite, ronda: string) =>
  (await pg.query<{ estado: string }>("select estado from rondas where id = $1", [ronda])).rows[0].estado;

describe("autorización del coordinador", () => {
  it.each([
    ["sin header", null, TOKEN],
    ["con otro token", "Bearer otro-token", TOKEN],
    ["sin el prefijo Bearer", TOKEN, TOKEN],
    ["si el servidor no tiene COORDINATOR_TOKEN", "Bearer ", undefined],
    ["si el servidor tiene COORDINATOR_TOKEN vacío", "Bearer ", ""],
  ])("responde 401 %s y no toca la ronda", async (_caso, authorization, esperado) => {
    const { db, pg, ronda } = await rondaConError();
    const { modelo, consultas } = modeloFalso(() => "{}");

    const reintento = await atenderReintento(db, { authorization, token: esperado, cuerpo: null, modelo });
    const nueva = await atenderNuevaRonda(db, { authorization, token: esperado });

    expect(reintento).toEqual({ status: 401, cuerpo: { error: "no_autorizado" } });
    expect(nueva).toEqual({ status: 401, cuerpo: { error: "no_autorizado" } });
    expect(consultas()).toBe(0);
    expect(await estadoDe(pg, ronda)).toBe("error_seleccion");
    expect(await db.rpc("ronda_actual_id")).toBe(ronda);
  });
});

describe("POST /api/coordinador/nueva-ronda", () => {
  it("abre una ronda limpia: las inscripciones anteriores ya no cuentan", async () => {
    const { db, ronda } = await rondaConError();

    const r = await atenderNuevaRonda(db, { authorization: BIEN, token: TOKEN });

    expect(r.status).toBe(200);
    const { ronda_id } = r.cuerpo as { ronda_id: string };
    expect(ronda_id).not.toBe(ronda);
    expect(await db.rpc("ronda_actual_id")).toBe(ronda_id);
    expect(await obtenerVista(db, "token-0")).toEqual({ vista: "sin_inscripcion" });
  });
});

describe("POST /api/coordinador/reintentar", () => {
  it("tras una falla del proveedor conserva las inscripciones y completa una sola selección", async () => {
    const { db, ids } = await rondaConError();
    const { modelo, consultas } = modeloFalso(coincidencia(ids[0], ids[1]));

    const primero = await atenderReintento(db, { authorization: BIEN, token: TOKEN, cuerpo: null, modelo });
    const segundo = await atenderReintento(db, { authorization: BIEN, token: TOKEN, cuerpo: null, modelo });

    expect(primero).toEqual({ status: 200, cuerpo: { reservada: true, estado: "propuesta" } });
    expect(segundo).toEqual({ status: 200, cuerpo: { reservada: false, estado: "propuesta" } });
    expect(consultas()).toBe(1);
    expect(await obtenerVista(db, "token-0")).toEqual({ vista: "invitada", motivo: "Su oferta resuelve tu necesidad." });
    expect(await obtenerVista(db, "token-1")).toEqual({ vista: "invitada", motivo: "Su oferta resuelve tu necesidad." });
    for (const t of ["token-2", "token-3", "token-4"]) {
      expect(await obtenerVista(db, t)).toEqual({ vista: "cerrada_sin_invitacion" });
    }
  });

  it("dos reintentos simultáneos ejecutan una sola selección", async () => {
    const { db, ids } = await rondaConError();
    const { modelo, consultas } = modeloFalso(coincidencia(ids[2], ids[3]));

    const rs = await Promise.all([
      atenderReintento(db, { authorization: BIEN, token: TOKEN, cuerpo: null, modelo }),
      atenderReintento(db, { authorization: BIEN, token: TOKEN, cuerpo: null, modelo }),
    ]);

    expect(rs.map((r) => (r.cuerpo as { reservada: boolean }).reservada).sort()).toEqual([false, true]);
    expect(consultas()).toBe(1);
  });

  it("acepta un ronda_id explícito en el cuerpo", async () => {
    const { db, ronda } = await rondaConError();
    await atenderNuevaRonda(db, { authorization: BIEN, token: TOKEN });
    const { modelo } = modeloFalso(() => JSON.stringify({ resultado: "sin_coincidencia", oferta_de: null, necesidad_de: null, motivo: null }));

    const r = await atenderReintento(db, { authorization: BIEN, token: TOKEN, cuerpo: { ronda_id: ronda }, modelo });

    expect(r).toEqual({ status: 200, cuerpo: { reservada: true, estado: "sin_coincidencia" } });
  });

  it("un ronda_id que no es uuid es 400", async () => {
    const { db } = await rondaConError();

    const r = await atenderReintento(db, { authorization: BIEN, token: TOKEN, cuerpo: { ronda_id: "x" }, modelo: caido().modelo });

    expect(r).toEqual({ status: 400, cuerpo: { error: "ronda_invalida" } });
  });

  it("retoma una selección que quedó colgada en 'seleccionando'", async () => {
    const { db, pg } = await crearDbPrueba();
    const { ronda, ids } = await prepararRonda(pg);
    await pg.query("update rondas set actualizada_en = now() - interval '10 minutes' where id = $1", [ronda]);
    const { modelo } = modeloFalso(coincidencia(ids[0], ids[4]));

    const r = await atenderReintento(db, { authorization: BIEN, token: TOKEN, cuerpo: null, modelo });

    expect(r).toEqual({ status: 200, cuerpo: { reservada: true, estado: "propuesta" } });
  });

  it("no interrumpe una selección en curso", async () => {
    const { db, pg, ronda } = await (async () => {
      const x = await crearDbPrueba();
      return { ...x, ...(await prepararRonda(x.pg)) };
    })();
    const { modelo, consultas } = modeloFalso(() => "{}");

    const r = await atenderReintento(db, { authorization: BIEN, token: TOKEN, cuerpo: null, modelo });

    expect(r).toEqual({ status: 200, cuerpo: { reservada: false, estado: "seleccionando" } });
    expect(consultas()).toBe(0);
    expect(await estadoDe(pg, ronda)).toBe("seleccionando");
  });
});
