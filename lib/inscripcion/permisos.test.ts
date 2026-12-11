import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { describe, expect, it } from "vitest";
import { crearDbPglite } from "@/lib/db/pglite";
import { obtenerVista } from "@/lib/estado/obtener";
import { registrar } from "./registrar";

const MIGRACIONES = join(import.meta.dirname, "..", "..", "supabase", "migrations");

/** Como Supabase: los roles de la Data API existen antes de las migraciones y no hay grants automáticos. */
async function baseConRolesSupabase() {
  const pg = await PGlite.create();
  await pg.exec("create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;");
  for (const f of readdirSync(MIGRACIONES).filter((f) => f.endsWith(".sql")).sort()) {
    await pg.exec(readFileSync(join(MIGRACIONES, f), "utf8"));
  }
  return pg;
}

describe("permisos de registrar", () => {
  it("solo service_role puede ejecutarla", async () => {
    const pg = await baseConRolesSupabase();
    const firma = "registrar(text,text,text,text,text)";

    const r = await pg.query<{ rol: string; puede: boolean }>(
      `select rol, has_function_privilege(rol, $1, 'execute') as puede
         from unnest(array['service_role','anon','authenticated']) as rol`,
      [firma],
    );

    expect(Object.fromEntries(r.rows.map((x) => [x.rol, x.puede]))).toEqual({
      service_role: true,
      anon: false,
      authenticated: false,
    });
  });

  it("el servidor como service_role inscribe y recupera el estado de la sesión", async () => {
    const pg = await baseConRolesSupabase();
    await pg.exec("set role service_role");
    const db = crearDbPglite(pg);

    const r = await registrar(db, "tok-1", { nombre: "Ana", ubicacion: "Mesa 3", oferta: "O", necesidad: "N" });

    expect(r).toMatchObject({ resultado: "inscrito" });
    expect(await obtenerVista(db, "tok-1")).toEqual({ vista: "esperando", fase: "inscripciones", inscritos: 1, cupo: 5 });
  });

  it("anon no puede inscribir", async () => {
    const pg = await baseConRolesSupabase();
    await pg.exec("set role anon");

    await expect(
      registrar(crearDbPglite(pg), "tok-1", { nombre: "Ana", ubicacion: "Mesa 3", oferta: "O", necesidad: "N" }),
    ).rejects.toThrow(/permission denied/);
  });
});
