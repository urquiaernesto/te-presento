import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { PGlite } from "@electric-sql/pglite";
import { describe, expect, it } from "vitest";
import { atenderRespuesta } from "@/lib/consentimiento/operacion";
import type { Db } from "@/lib/db/tipos";
import { obtenerVista } from "@/lib/estado/obtener";
import { registrar } from "@/lib/inscripcion/registrar";
import { ejecutarSeleccion } from "@/lib/matching/ejecutar";
import type { ClienteModelo } from "@/lib/matching/tipos";
import { crearDbPruebaSupabase } from "./db";

/**
 * Regla de permisos (docs/CONTRATO.md §10): solo service_role usa la base. Se prueba con los roles de
 * Supabase y sin concesiones automáticas, como en el proyecto real.
 */

const ROLES_PUBLICOS = ["anon", "authenticated"] as const;

/** Todas las funciones del esquema public, cada una con una llamada de argumentos nulos. */
async function funcionesPublicas(pg: PGlite) {
  const r = await pg.query<{ nombre: string; llamada: string }>(`
    select p.proname as nombre,
           format('select public.%I(%s)', p.proname,
                  coalesce((select string_agg(format('null::%s', format_type(t, null)), ', ' order by i)
                              from unnest(p.proargtypes::oid[]) with ordinality as a(t, i)), '')) as llamada
      from pg_proc p
     where p.pronamespace = 'public'::regnamespace
     order by 1`);
  return r.rows;
}

async function tablasPublicas(pg: PGlite) {
  const r = await pg.query<{ nombre: string }>(
    "select relname as nombre from pg_class where relnamespace = 'public'::regnamespace and relkind in ('r','v','m','p') order by 1",
  );
  return r.rows.map((x) => x.nombre);
}

describe("permisos: anon y authenticated no tocan nada", () => {
  it("ninguna función del esquema public es ejecutable por anon ni authenticated", async () => {
    const { pg } = await crearDbPruebaSupabase();
    const funciones = await funcionesPublicas(pg);
    expect(funciones.map((f) => f.nombre)).toEqual(
      expect.arrayContaining([
        "datos_seleccion", "guardar_seleccion", "leer_estado", "nueva_ronda",
        "registrar", "reservar_reintento", "responder", "resumen_sala", "ronda_actual_id",
      ]),
    );

    const ejecutables: string[] = [];
    for (const rol of ROLES_PUBLICOS) {
      for (const f of funciones) {
        await pg.exec(`set role ${rol}`);
        const error = await pg.query(f.llamada).then(() => null, (e: Error) => e.message);
        await pg.exec("reset role");
        if (!/permission denied for function/.test(error ?? "")) ejecutables.push(`${rol} → ${f.nombre}: ${error ?? "ok"}`);
      }
    }
    expect(ejecutables).toEqual([]);
  });

  it("ninguna tabla del esquema public es legible por anon ni authenticated", async () => {
    const { pg } = await crearDbPruebaSupabase();
    const tablas = await tablasPublicas(pg);
    expect(tablas).toEqual(expect.arrayContaining(["decisiones", "participantes", "propuestas", "rondas"]));

    const legibles: string[] = [];
    for (const rol of ROLES_PUBLICOS) {
      for (const t of tablas) {
        await pg.exec(`set role ${rol}`);
        const error = await pg.query(`select 1 from public.${t} limit 1`).then(() => null, (e: Error) => e.message);
        await pg.exec("reset role");
        if (!/permission denied for (table|view|materialized view)/.test(error ?? "")) legibles.push(`${rol} → ${t}: ${error ?? "ok"}`);
      }
    }
    expect(legibles).toEqual([]);
  });
});

describe("permisos: 0035_permisos.sql", () => {
  it("es idempotente: aplicarla otra vez no cambia ningún privilegio", async () => {
    const { pg } = await crearDbPruebaSupabase();
    const acls = async () =>
      (await pg.query<{ acl: string }>(`
        select string_agg(x, ';' order by x) as acl from (
          select proname || '=' || coalesce(proacl::text, '') as x from pg_proc where pronamespace = 'public'::regnamespace
          union all
          select relname || '=' || coalesce(relacl::text, '') from pg_class where relnamespace = 'public'::regnamespace
          union all
          select c.relname || '.' || a.attname || '=' || a.attacl::text
            from pg_attribute a join pg_class c on c.oid = a.attrelid
           where c.relnamespace = 'public'::regnamespace and a.attacl is not null
        ) s`)).rows[0].acl;
    const antes = await acls();

    await pg.exec(readFileSync(join(import.meta.dirname, "..", "supabase", "migrations", "0035_permisos.sql"), "utf8"));

    expect(await acls()).toBe(antes);
  });
});

/** Modelo falso: elige a (ofrece) → b (necesita), o lanza como un proveedor caído. */
function modelo(elegir: () => { a: string; b: string } | Error): ClienteModelo {
  return {
    async completar() {
      const r = elegir();
      if (r instanceof Error) throw r;
      return JSON.stringify({ resultado: "coincidencia", oferta_de: r.a, necesidad_de: r.b, motivo: "Su oferta resuelve tu necesidad." });
    },
  };
}

const TOKENS = ["t0", "t1", "t2", "t3", "t4"];

/** Como service_role desde el principio: ronda nueva y cinco inscripciones. */
async function rondaLlenaComoServidor() {
  const { db, pg } = await crearDbPruebaSupabase();
  await pg.exec("set role service_role");
  const ronda = await db.rpc<string>("nueva_ronda");
  const ids: string[] = [];
  let reservada: string | null = null;
  for (const [i, t] of TOKENS.entries()) {
    const r = await registrar(db, t, { nombre: `Persona ${i}`, ubicacion: `Mesa ${i}`, oferta: `oferta ${i}`, necesidad: `necesidad ${i}` });
    if (r.resultado !== "inscrito") throw new Error(`inscripción ${t}: ${r.resultado}`);
    ids.push(r.participante_id);
    if (r.debe_seleccionar) reservada = r.ronda_id;
  }
  expect(reservada).toBe(ronda);
  return { db, ronda, ids };
}

const responder = (db: Db, token: string, decision: string) => atenderRespuesta(db, token, { decision });

describe("permisos: service_role recorre el flujo completo", () => {
  it("ronda nueva → cinco inscripciones → selección → propuesta → dos aceptaciones → presentada", async () => {
    const { db, ronda, ids } = await rondaLlenaComoServidor();

    expect(await ejecutarSeleccion(db, ronda, modelo(() => ({ a: ids[0], b: ids[1] })))).toEqual({ aplicado: true, estado: "propuesta" });
    expect(await obtenerVista(db, "t0")).toEqual({ vista: "invitada", motivo: "Su oferta resuelve tu necesidad." });

    expect((await responder(db, "t0", "acepta")).cuerpo).toEqual({ vista: "aceptaste_esperando", motivo: "Su oferta resuelve tu necesidad." });
    expect((await responder(db, "t1", "acepta")).cuerpo).toEqual({
      vista: "presentada",
      motivo: "Su oferta resuelve tu necesidad.",
      contraparte: { nombre: "Persona 0", ubicacion: "Mesa 0" },
    });
    expect(await obtenerVista(db, "t2")).toEqual({ vista: "cerrada_sin_invitacion" });
  });

  it("un rechazo cierra la ronda para ambos invitados", async () => {
    const { db, ronda, ids } = await rondaLlenaComoServidor();
    await ejecutarSeleccion(db, ronda, modelo(() => ({ a: ids[3], b: ids[4] })));

    expect((await responder(db, "t4", "declina")).cuerpo).toEqual({ vista: "cerrada_rechazo" });
    expect(await obtenerVista(db, "t3")).toEqual({ vista: "cerrada_rechazo" });
  });

  it("un error del proveedor se reintenta una sola vez y termina en propuesta", async () => {
    const { db, ronda, ids } = await rondaLlenaComoServidor();

    expect(await ejecutarSeleccion(db, ronda, modelo(() => new Error("proveedor caído")))).toEqual({ aplicado: true, estado: "error_seleccion" });
    expect(await obtenerVista(db, "t0")).toEqual({ vista: "esperando", fase: "seleccionando", inscritos: 5, cupo: 5 });

    expect(await db.rpc("reservar_reintento", { p_ronda_id: ronda })).toBe(true);
    expect(await db.rpc("reservar_reintento", { p_ronda_id: ronda })).toBe(false);
    expect(await ejecutarSeleccion(db, ronda, modelo(() => ({ a: ids[2], b: ids[0] })))).toEqual({ aplicado: true, estado: "propuesta" });
    expect(await obtenerVista(db, "t2")).toEqual({ vista: "invitada", motivo: "Su oferta resuelve tu necesidad." });
  });
});
