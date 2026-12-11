import type { PGlite } from "@electric-sql/pglite";
import type { Db } from "./tipos";

/** Implementación para pruebas: llama la función con notación de argumentos con nombre. */
export function crearDbPglite(pg: PGlite): Db {
  return {
    async rpc<T>(nombre: string, args: Record<string, unknown> = {}) {
      if (!/^[a-z_][a-z0-9_]*$/.test(nombre)) throw new Error(`nombre inválido: ${nombre}`);
      const claves = Object.keys(args);
      for (const k of claves) {
        if (!/^[a-z_][a-z0-9_]*$/.test(k)) throw new Error(`argumento inválido: ${k}`);
      }
      const lista = claves.map((k, i) => `${k} => $${i + 1}`).join(", ");
      const valores = claves.map((k) => {
        const v = args[k];
        return v !== null && typeof v === "object" && !(v instanceof Date) ? JSON.stringify(v) : v;
      });
      const res = await pg.query<{ r: T }>(`select ${nombre}(${lista}) as r`, valores);
      return res.rows[0]?.r as T;
    },
  };
}
