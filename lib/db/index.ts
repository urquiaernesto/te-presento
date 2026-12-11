import "server-only";
import { crearDbSupabase } from "./supabase";
import type { Db } from "./tipos";

export type { Db } from "./tipos";

let db: Db | null = null;

/** Db de producción (Supabase). Lee el entorno al primer uso, no al compilar. */
export function obtenerDb(): Db {
  if (!db) {
    const url = process.env.SUPABASE_URL;
    const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!url || !key) throw new Error("Faltan SUPABASE_URL o SUPABASE_SERVICE_ROLE_KEY");
    db = crearDbSupabase(url, key);
  }
  return db;
}
