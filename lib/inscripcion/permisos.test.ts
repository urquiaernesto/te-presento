import { describe, expect, it } from "vitest";
import { crearDbPruebaSupabase } from "@/test/db";
import { crearDbPglite } from "@/lib/db/pglite";
import { obtenerVista } from "@/lib/estado/obtener";
import { registrar } from "./registrar";

describe("permisos de registrar", () => {
  it("solo service_role puede ejecutarla", async () => {
    const { pg } = await crearDbPruebaSupabase();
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
    const { pg } = await crearDbPruebaSupabase();
    await pg.exec("set role service_role");
    const db = crearDbPglite(pg);

    const r = await registrar(db, "tok-1", { nombre: "Ana", ubicacion: "Mesa 3", oferta: "O", necesidad: "N" });

    expect(r).toMatchObject({ resultado: "inscrito" });
    expect(await obtenerVista(db, "tok-1")).toEqual({ vista: "esperando", fase: "inscripciones", inscritos: 1, cupo: 5 });
  });

  it("anon no puede inscribir", async () => {
    const { pg } = await crearDbPruebaSupabase();
    await pg.exec("set role anon");

    await expect(
      registrar(crearDbPglite(pg), "tok-1", { nombre: "Ana", ubicacion: "Mesa 3", oferta: "O", necesidad: "N" }),
    ).rejects.toThrow(/permission denied/);
  });
});
