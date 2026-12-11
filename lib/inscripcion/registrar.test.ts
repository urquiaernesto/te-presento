import type { PGlite } from "@electric-sql/pglite";
import { describe, expect, it } from "vitest";
import { obtenerVista } from "@/lib/estado/obtener";
import { crearDbPrueba } from "@/test/db";
import { registrar, type DatosInscripcion } from "./registrar";

/** Lo que Supabase conserva: la tabla privada es el resultado observable del criterio. */
async function inscripcionesGuardadas(pg: PGlite) {
  const r = await pg.query("select nombre, ubicacion, oferta, necesidad from participantes order by creado_en, nombre");
  return r.rows;
}

const datos = (n: number): DatosInscripcion => ({
  nombre: `Persona ${n}`,
  ubicacion: `Mesa ${n}`,
  oferta: `Oferta ${n}`,
  necesidad: `Necesidad ${n}`,
});

describe("registrar", () => {
  it("conserva la inscripción y el lugar de la sesión al recargar", async () => {
    const { db } = await crearDbPrueba();

    const r = await registrar(db, "tok-1", datos(1));

    expect(r).toMatchObject({ resultado: "inscrito", debe_seleccionar: false });
    expect(await obtenerVista(db, "tok-1")).toEqual({ vista: "esperando", fase: "inscripciones", inscritos: 1, cupo: 5 });
  });

  it("con cuatro inscripciones, todas las sesiones siguen en espera al recargar", async () => {
    const { db } = await crearDbPrueba();
    for (const n of [1, 2, 3, 4]) {
      expect(await registrar(db, `tok-${n}`, datos(n))).toMatchObject({ resultado: "inscrito", debe_seleccionar: false });
    }

    for (const n of [1, 2, 3, 4]) {
      expect(await obtenerVista(db, `tok-${n}`)).toEqual({ vista: "esperando", fase: "inscripciones", inscritos: 4, cupo: 5 });
    }
  });

  it("un reenvío desde la misma sesión conserva una sola inscripción con los datos nuevos", async () => {
    const { db, pg } = await crearDbPrueba();
    const primera = await registrar(db, "tok-1", datos(1));

    const reenvio = await registrar(db, "tok-1", { ...datos(1), oferta: "Oferta corregida" });

    expect(reenvio).toEqual(primera);
    expect(await obtenerVista(db, "tok-1")).toMatchObject({ vista: "esperando", inscritos: 1 });
    expect(await inscripcionesGuardadas(pg)).toEqual([
      { nombre: "Persona 1", ubicacion: "Mesa 1", oferta: "Oferta corregida", necesidad: "Necesidad 1" },
    ]);
  });

  it("la quinta inscripción reserva una sola selección y las cinco sesiones pasan a «seleccionando»", async () => {
    const { db } = await crearDbPrueba();
    for (const n of [1, 2, 3, 4]) await registrar(db, `tok-${n}`, datos(n));

    const quinta = await registrar(db, "tok-5", datos(5));

    expect(quinta).toMatchObject({ resultado: "inscrito", debe_seleccionar: true });
    for (const n of [1, 2, 3, 4, 5]) {
      expect(await obtenerVista(db, `tok-${n}`)).toEqual({ vista: "esperando", fase: "seleccionando", inscritos: 5, cupo: 5 });
    }
  });

  it("con solicitudes simultáneas solo una obtiene la selección y la ronda admite cinco personas", async () => {
    const { db, pg } = await crearDbPrueba();
    for (const n of [1, 2, 3]) await registrar(db, `tok-${n}`, datos(n));

    const resultados = await Promise.all(
      [4, 5, 6, 7, 5, 4].map((n) => registrar(db, `tok-${n}`, datos(n))),
    );

    expect(resultados.filter((r) => r.resultado === "inscrito" && r.debe_seleccionar)).toHaveLength(1);
    expect(resultados.filter((r) => r.resultado === "ronda_llena")).toHaveLength(2);
    expect(await inscripcionesGuardadas(pg)).toHaveLength(5);
    expect(await obtenerVista(db, "tok-6")).toEqual({ vista: "sin_inscripcion" });
  });

  it("reenviar la quinta inscripción no reserva otra selección", async () => {
    const { db } = await crearDbPrueba();
    for (const n of [1, 2, 3, 4, 5]) await registrar(db, `tok-${n}`, datos(n));

    const reenvio = await registrar(db, "tok-5", { ...datos(5), oferta: "Otra" });

    expect(reenvio).toMatchObject({ resultado: "inscrito", debe_seleccionar: false });
  });
});
