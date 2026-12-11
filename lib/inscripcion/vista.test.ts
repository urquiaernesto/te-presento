import { describe, expect, it } from "vitest";
import { obtenerVista } from "@/lib/estado/obtener";
import { crearDbPrueba } from "@/test/db";
import { registrar } from "./registrar";

/** Ronda completa con cinco sesiones; luego la selección (ticket #3) deja la ronda en `estado`. */
async function rondaCompletaEn(estado: string) {
  const { db, pg } = await crearDbPrueba();
  for (const n of [1, 2, 3, 4, 5]) {
    await registrar(db, `tok-${n}`, { nombre: `P${n}`, ubicacion: `Mesa ${n}`, oferta: `O${n}`, necesidad: `N${n}` });
  }
  await pg.query("update rondas set estado = $1 where id = ronda_actual_id()", [estado]);
  return db;
}

describe("vista de inscripción", () => {
  it("una selección fallida se sigue viendo como «buscando coincidencia»", async () => {
    const db = await rondaCompletaEn("error_seleccion");

    expect(await obtenerVista(db, "tok-3")).toEqual({ vista: "esperando", fase: "seleccionando", inscritos: 5, cupo: 5 });
  });

  it("sin coincidencia, las cinco sesiones ven el cierre", async () => {
    const db = await rondaCompletaEn("sin_coincidencia");

    for (const n of [1, 2, 3, 4, 5]) {
      expect(await obtenerVista(db, `tok-${n}`)).toEqual({ vista: "cerrada_sin_coincidencia" });
    }
  });
});
