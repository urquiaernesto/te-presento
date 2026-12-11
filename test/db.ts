import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { crearDbPglite } from "@/lib/db/pglite";
import type { Db } from "@/lib/db/tipos";

const MIGRACIONES = join(import.meta.dirname, "..", "supabase", "migrations");

/** Base nueva en memoria con todas las migraciones aplicadas en orden. */
export async function crearDbPrueba(): Promise<{ db: Db; pg: PGlite }> {
  const pg = await PGlite.create();
  const archivos = readdirSync(MIGRACIONES).filter((f) => f.endsWith(".sql")).sort();
  for (const f of archivos) {
    await pg.exec(readFileSync(join(MIGRACIONES, f), "utf8"));
  }
  return { db: crearDbPglite(pg), pg };
}
