import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { crearDbPglite } from "@/lib/db/pglite";
import type { Db } from "@/lib/db/tipos";

const MIGRACIONES = join(import.meta.dirname, "..", "supabase", "migrations");

async function aplicarMigraciones(pg: PGlite) {
  const archivos = readdirSync(MIGRACIONES).filter((f) => f.endsWith(".sql")).sort();
  for (const f of archivos) {
    await pg.exec(readFileSync(join(MIGRACIONES, f), "utf8"));
  }
}

/** Base nueva en memoria con todas las migraciones aplicadas en orden. */
export async function crearDbPrueba(): Promise<{ db: Db; pg: PGlite }> {
  const pg = await PGlite.create();
  await aplicarMigraciones(pg);
  return { db: crearDbPglite(pg), pg };
}

/**
 * Como en Supabase con las concesiones automáticas de la Data API apagadas: los roles anon,
 * authenticated y service_role existen antes de las migraciones y no reciben nada por defecto.
 * La sesión sigue como superusuario; usá `set role` para actuar como uno de ellos.
 */
export async function crearDbPruebaSupabase(): Promise<{ db: Db; pg: PGlite }> {
  const pg = await PGlite.create();
  await pg.exec("create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;");
  await aplicarMigraciones(pg);
  return { db: crearDbPglite(pg), pg };
}
