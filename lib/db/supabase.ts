import { createClient } from "@supabase/supabase-js";
import type { Db } from "./tipos";

/** Implementación de producción: service role, solo en el servidor. */
export function crearDbSupabase(url: string, serviceRoleKey: string): Db {
  const cliente = createClient(url, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  return {
    async rpc<T>(nombre: string, args: Record<string, unknown> = {}) {
      const { data, error } = await cliente.rpc(nombre, args);
      if (error) throw new Error(`rpc ${nombre}: ${error.message}`);
      return data as T;
    },
  };
}
