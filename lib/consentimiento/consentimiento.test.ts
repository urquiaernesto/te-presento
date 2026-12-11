import { describe, expect, it } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { crearDbPrueba } from "@/test/db";
import type { Db } from "@/lib/db/tipos";
import { obtenerVista } from "@/lib/estado/obtener";
import { atenderRespuesta } from "./operacion";

const MOTIVO = "Quien automatiza cobros para pymes puede ahorrarte los viernes que pasás persiguiendo facturas.";

const PERSONAS = {
  ana: { token: "tok-ana", nombre: "Ana", ubicacion: "Mesa 3, junto a la ventana" },
  beto: { token: "tok-beto", nombre: "Beto", ubicacion: "Barra del café" },
  carla: { token: "tok-carla", nombre: "Carla", ubicacion: "Escenario principal" },
  dario: { token: "tok-dario", nombre: "Darío", ubicacion: "Pasillo norte" },
  elena: { token: "tok-elena", nombre: "Elena", ubicacion: "Terraza" },
} as const;
type Quien = keyof typeof PERSONAS;
const TODOS = Object.keys(PERSONAS) as Quien[];
const NO_INVITADOS: Quien[] = ["carla", "dario", "elena"];

interface Ensayo {
  db: Db;
  pg: PGlite;
  ids: Record<Quien, string>;
  estado: (q: Quien) => Promise<unknown>;
  responder: (q: Quien, decision: unknown) => Promise<{ status: number; cuerpo: unknown }>;
}

/** Ronda actual con cinco inscritos y una propuesta de ensayo Ana ↔ Beto, sembrada directo en la base. */
async function ensayoConPropuesta(): Promise<Ensayo> {
  const { db, pg } = await crearDbPrueba();
  const ronda = (await pg.query<{ id: string }>("select ronda_actual_id() as id")).rows[0].id;
  const ids = {} as Record<Quien, string>;
  for (const q of TODOS) {
    const p = PERSONAS[q];
    const r = await pg.query<{ id: string }>(
      `insert into participantes (ronda_id, token_sesion, nombre, ubicacion, oferta, necesidad)
       values ($1, $2, $3, $4, 'oferta de ' || $3, 'necesidad de ' || $3) returning id`,
      [ronda, p.token, p.nombre, p.ubicacion],
    );
    ids[q] = r.rows[0].id;
  }
  await pg.query("insert into propuestas (ronda_id, participante_a, participante_b, motivo) values ($1, $2, $3, $4)", [
    ronda,
    ids.ana,
    ids.beto,
    MOTIVO,
  ]);
  await pg.query("update rondas set estado = 'propuesta' where id = $1", [ronda]);
  return {
    db,
    pg,
    ids,
    estado: (q) => obtenerVista(db, PERSONAS[q].token),
    responder: (q, decision) => atenderRespuesta(db, PERSONAS[q].token, { decision }),
  };
}

/** Datos de otras personas (nombre, ubicación, id) que aparecen en el JSON que recibe `q`. */
function filtraciones(e: Ensayo, q: Quien, cuerpo: unknown, permitido: Quien[] = []): string[] {
  const texto = JSON.stringify(cuerpo);
  const fugas: string[] = [];
  for (const otro of TODOS) {
    if (otro === q || permitido.includes(otro)) continue;
    const p = PERSONAS[otro];
    for (const dato of [p.nombre, p.ubicacion, e.ids[otro]]) {
      if (texto.includes(dato)) fugas.push(`${otro}: ${dato}`);
    }
  }
  // Tampoco su propio id interno.
  if (texto.includes(e.ids[q])) fugas.push(`propio id de ${q}`);
  return fugas;
}

describe("vista de una propuesta recién publicada", () => {
  it("solo los dos invitados ven el motivo; los otros tres reciben el cierre", async () => {
    const e = await ensayoConPropuesta();
    expect(await e.estado("ana")).toEqual({ vista: "invitada", motivo: MOTIVO });
    expect(await e.estado("beto")).toEqual({ vista: "invitada", motivo: MOTIVO });
    for (const q of NO_INVITADOS) {
      expect(await e.estado(q)).toEqual({ vista: "cerrada_sin_invitacion" });
    }
  });
});

describe("primera aceptación", () => {
  it("deja la presentación pendiente y ninguna de las cinco respuestas revela a una contraparte", async () => {
    const e = await ensayoConPropuesta();
    const r = await e.responder("ana", "acepta");
    expect(r).toEqual({ status: 200, cuerpo: { vista: "aceptaste_esperando", motivo: MOTIVO } });
    expect(filtraciones(e, "ana", r.cuerpo)).toEqual([]);

    expect(await e.estado("ana")).toEqual({ vista: "aceptaste_esperando", motivo: MOTIVO });
    expect(await e.estado("beto")).toEqual({ vista: "invitada", motivo: MOTIVO });
    for (const q of NO_INVITADOS) expect(await e.estado(q)).toEqual({ vista: "cerrada_sin_invitacion" });
    for (const q of TODOS) expect(filtraciones(e, q, await e.estado(q))).toEqual([]);
  });

  it("repetir el toque o recargar conserva una sola aceptación", async () => {
    const e = await ensayoConPropuesta();
    await e.responder("ana", "acepta");
    const otra = await e.responder("ana", "acepta");
    expect(otra).toEqual({ status: 200, cuerpo: { vista: "aceptaste_esperando", motivo: MOTIVO } });
    // Recarga: misma vista. Dos toques de Ana no cuentan como dos aceptaciones.
    expect(await e.estado("ana")).toEqual({ vista: "aceptaste_esperando", motivo: MOTIVO });
    expect(await e.estado("beto")).toEqual({ vista: "invitada", motivo: MOTIVO });
  });

  it("dos toques simultáneos de la misma persona cuentan como una aceptación", async () => {
    const e = await ensayoConPropuesta();
    const [r1, r2] = await Promise.all([e.responder("ana", "acepta"), e.responder("ana", "acepta")]);
    expect(r1.cuerpo).toEqual({ vista: "aceptaste_esperando", motivo: MOTIVO });
    expect(r2.cuerpo).toEqual({ vista: "aceptaste_esperando", motivo: MOTIVO });
    expect(await e.estado("beto")).toEqual({ vista: "invitada", motivo: MOTIVO });
  });
});

describe("segunda aceptación", () => {
  it("revela a cada integrante solo el nombre y la ubicación de su contraparte; los otros tres siguen cerrados al recargar", async () => {
    const e = await ensayoConPropuesta();
    await e.responder("ana", "acepta");
    // Antes de la segunda aceptación: nadie recibe datos de otra persona.
    for (const q of TODOS) expect(filtraciones(e, q, await e.estado(q))).toEqual([]);

    const r = await e.responder("beto", "acepta");
    expect(r).toEqual({
      status: 200,
      cuerpo: {
        vista: "presentada",
        motivo: MOTIVO,
        contraparte: { nombre: "Ana", ubicacion: "Mesa 3, junto a la ventana" },
      },
    });
    expect(await e.estado("ana")).toEqual({
      vista: "presentada",
      motivo: MOTIVO,
      contraparte: { nombre: "Beto", ubicacion: "Barra del café" },
    });
    expect(filtraciones(e, "ana", await e.estado("ana"), ["beto"])).toEqual([]);
    expect(filtraciones(e, "beto", r.cuerpo, ["ana"])).toEqual([]);

    for (const recarga of [1, 2]) {
      for (const q of NO_INVITADOS) {
        const v = await e.estado(q);
        expect(v, `${q}, recarga ${recarga}`).toEqual({ vista: "cerrada_sin_invitacion" });
        expect(filtraciones(e, q, v)).toEqual([]);
      }
    }
  });

  it("un no invitado no puede responder ni cambiar la ronda", async () => {
    const e = await ensayoConPropuesta();
    expect(await e.responder("carla", "acepta")).toEqual({ status: 403, cuerpo: { error: "no_invitado" } });
    expect(await e.responder("dario", "declina")).toEqual({ status: 403, cuerpo: { error: "no_invitado" } });
    expect(await e.estado("ana")).toEqual({ vista: "invitada", motivo: MOTIVO });
    await e.responder("ana", "acepta");
    await e.responder("beto", "acepta");
    expect(await e.responder("elena", "acepta")).toEqual({ status: 403, cuerpo: { error: "no_invitado" } });
    expect(await e.estado("elena")).toEqual({ vista: "cerrada_sin_invitacion" });
  });
});

describe("rechazo", () => {
  const CIERRE = { vista: "cerrada_rechazo" };

  async function esperarCierreDefinitivo(e: Ensayo) {
    expect(await e.estado("ana")).toEqual(CIERRE);
    expect(await e.estado("beto")).toEqual(CIERRE);
    for (const q of NO_INVITADOS) expect(await e.estado(q)).toEqual({ vista: "cerrada_sin_invitacion" });
    for (const q of TODOS) expect(filtraciones(e, q, await e.estado(q))).toEqual([]);
    // Definitivo: nadie puede reabrirla ni cambiar su decisión.
    for (const q of ["ana", "beto"] as const) {
      for (const d of ["acepta", "declina"]) expect(await e.responder(q, d)).toEqual({ status: 200, cuerpo: CIERRE });
    }
    expect(await e.estado("ana")).toEqual(CIERRE);
    expect(await e.estado("beto")).toEqual(CIERRE);
  }

  it("un rechazo cierra la ronda para ambos invitados sin revelar identidades", async () => {
    const e = await ensayoConPropuesta();
    expect(await e.responder("beto", "declina")).toEqual({ status: 200, cuerpo: CIERRE });
    await esperarCierreDefinitivo(e);
  });

  it("un rechazo después de una aceptación también cierra la ronda", async () => {
    const e = await ensayoConPropuesta();
    await e.responder("ana", "acepta");
    expect(await e.responder("beto", "declina")).toEqual({ status: 200, cuerpo: CIERRE });
    await esperarCierreDefinitivo(e);
  });

  it("quien ya aceptó no puede retractarse con un rechazo: la primera decisión gana", async () => {
    const e = await ensayoConPropuesta();
    await e.responder("ana", "acepta");
    expect(await e.responder("ana", "declina")).toEqual({
      status: 200,
      cuerpo: { vista: "aceptaste_esperando", motivo: MOTIVO },
    });
    expect(await e.estado("beto")).toEqual({ vista: "invitada", motivo: MOTIVO });
  });

  it.each([
    ["el rechazo llega primero", ["declina", "acepta"]],
    ["la aceptación llega primero", ["acepta", "declina"]],
  ] as const)("rechazo y aceptación simultáneos cierran la ronda (%s)", async (_, orden) => {
    const e = await ensayoConPropuesta();
    const quien = { declina: "beto", acepta: "ana" } as const;
    await Promise.all(orden.map((d) => e.responder(quien[d], d)));
    await esperarCierreDefinitivo(e);
    // Una única decisión por persona.
    const filas = await e.pg.query<{ participante_id: string; n: number }>(
      "select participante_id, count(*)::int as n from decisiones group by participante_id",
    );
    for (const f of filas.rows) expect(f.n).toBe(1);
  });
});

describe("POST /api/respuesta: errores", () => {
  it("sin cookie -> 401; decisión inválida -> 400", async () => {
    const e = await ensayoConPropuesta();
    expect(await atenderRespuesta(e.db, null, { decision: "acepta" })).toEqual({ status: 401, cuerpo: { error: "sin_sesion" } });
    for (const cuerpo of [{ decision: "quizas" }, {}, null, "acepta", { decision: ["acepta"] }]) {
      expect(await atenderRespuesta(e.db, PERSONAS.ana.token, cuerpo)).toEqual({
        status: 400,
        cuerpo: { error: "decision_invalida" },
      });
    }
    expect(await e.estado("ana")).toEqual({ vista: "invitada", motivo: MOTIVO });
  });

  it("una sesión que no está en la ronda actual -> 403", async () => {
    const e = await ensayoConPropuesta();
    expect(await atenderRespuesta(e.db, "tok-desconocido", { decision: "acepta" })).toEqual({
      status: 403,
      cuerpo: { error: "no_invitado" },
    });
  });
});
