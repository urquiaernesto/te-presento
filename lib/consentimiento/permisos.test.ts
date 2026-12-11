import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { describe, expect, it } from "vitest";

const MIGRACIONES = join(import.meta.dirname, "..", "..", "supabase", "migrations");

/** Como en Supabase con las concesiones automáticas de la Data API apagadas: los roles existen, sin privilegios. */
async function baseConRolesSupabase(): Promise<PGlite> {
  const pg = await PGlite.create();
  await pg.exec("create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;");
  for (const f of readdirSync(MIGRACIONES).filter((f) => f.endsWith(".sql")).sort()) {
    await pg.exec(readFileSync(join(MIGRACIONES, f), "utf8"));
  }
  return pg;
}

describe("permisos de las funciones de #4", () => {
  it("solo service_role puede ejecutar responder y leer_estado (que usa POST /api/respuesta)", async () => {
    const pg = await baseConRolesSupabase();
    const puede = async (rol: string, fn: string) =>
      (await pg.query<{ ok: boolean }>("select has_function_privilege($1, $2, 'execute') as ok", [rol, fn])).rows[0].ok;

    for (const fn of ["responder(text, text)", "leer_estado(text)", "ronda_actual_id()"]) {
      expect(await puede("service_role", fn), `service_role → ${fn}`).toBe(true);
      expect(await puede("anon", fn), `anon → ${fn}`).toBe(false);
      expect(await puede("authenticated", fn), `authenticated → ${fn}`).toBe(false);
    }
  });

  it("service_role completa el recorrido de dos aceptaciones con solo los privilegios concedidos", async () => {
    const pg = await baseConRolesSupabase();
    const ronda = (await pg.query<{ id: string }>("select ronda_actual_id() as id")).rows[0].id;
    const ids: string[] = [];
    for (const t of ["t1", "t2", "t3", "t4", "t5"]) {
      const r = await pg.query<{ id: string }>(
        "insert into participantes (ronda_id, token_sesion, nombre, ubicacion, oferta, necesidad) values ($1, $2, $2, 'aquí', 'o', 'n') returning id",
        [ronda, t],
      );
      ids.push(r.rows[0].id);
    }
    await pg.query("insert into propuestas values ($1, $2, $3, 'motivo')", [ronda, ids[0], ids[1]]);
    await pg.query("update rondas set estado = 'propuesta'");

    await pg.exec("set role service_role");
    const r1 = await pg.query<{ r: unknown }>("select responder(p_token => 't1', p_decision => 'acepta') as r");
    const r2 = await pg.query<{ r: unknown }>("select responder(p_token => 't2', p_decision => 'acepta') as r");
    const crudo = await pg.query<{ r: { contraparte: unknown } }>("select leer_estado(p_token => 't1') as r");
    expect(r1.rows[0].r).toEqual({ resultado: "registrada", estado: "propuesta" });
    expect(r2.rows[0].r).toEqual({ resultado: "registrada", estado: "presentada" });
    expect(crudo.rows[0].r.contraparte).toEqual({ nombre: "t2", ubicacion: "aquí" });

    await pg.exec("reset role; set role anon");
    await expect(pg.query("select responder(p_token => 't3', p_decision => 'declina')")).rejects.toThrow(/permission denied/);
  });
});
