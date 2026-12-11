import { describe, expect, it } from "vitest";
import { crearDbPrueba } from "@/test/db";
import { inscribir } from "./inscribir";

const cuerpo = (n: number) => ({ nombre: ` P${n} `, ubicacion: `Mesa ${n}`, oferta: `O${n}`, necesidad: `N${n}` });
const token = (t: string) => async () => t;

describe("inscribir (POST /api/inscripcion)", () => {
  it("rechaza campos vacíos o ausentes sin abrir sesión", async () => {
    const { db } = await crearDbPrueba();
    let sesionAbierta = false;

    const r = await inscribir(db, { nombre: "Ana", ubicacion: "   ", oferta: 3 }, async () => {
      sesionAbierta = true;
      return "tok";
    });

    expect(r).toEqual({ status: 400, cuerpo: { error: "datos_invalidos", campos: ["ubicacion", "oferta", "necesidad"] }, seleccionar: null });
    expect(sesionAbierta).toBe(false);
  });

  it("rechaza un cuerpo que no es un objeto", async () => {
    const { db } = await crearDbPrueba();

    const r = await inscribir(db, null, token("tok"));

    expect(r).toMatchObject({ status: 400, cuerpo: { error: "datos_invalidos", campos: ["nombre", "ubicacion", "oferta", "necesidad"] } });
  });

  it("rechaza textos demasiado largos", async () => {
    const { db } = await crearDbPrueba();

    const r = await inscribir(db, { ...cuerpo(1), necesidad: "x".repeat(2001) }, token("tok"));

    expect(r).toMatchObject({ status: 400, cuerpo: { campos: ["necesidad"] } });
  });

  it("inscribe y responde la vista de espera de la sesión", async () => {
    const { db } = await crearDbPrueba();

    const r = await inscribir(db, cuerpo(1), token("tok-1"));

    expect(r).toEqual({ status: 200, cuerpo: { vista: "esperando", fase: "inscripciones", inscritos: 1, cupo: 5 }, seleccionar: null });
  });

  it("la quinta inscripción pide ejecutar la selección de su ronda", async () => {
    const { db } = await crearDbPrueba();
    for (const n of [1, 2, 3, 4]) await inscribir(db, cuerpo(n), token(`tok-${n}`));

    const r = await inscribir(db, cuerpo(5), token("tok-5"));

    expect(r.status).toBe(200);
    expect(r.cuerpo).toEqual({ vista: "esperando", fase: "seleccionando", inscritos: 5, cupo: 5 });
    expect(r.seleccionar).toMatch(/^[0-9a-f-]{36}$/);
  });

  it("una sexta persona recibe 409 ronda_llena", async () => {
    const { db } = await crearDbPrueba();
    for (const n of [1, 2, 3, 4, 5]) await inscribir(db, cuerpo(n), token(`tok-${n}`));

    const r = await inscribir(db, cuerpo(6), token("tok-6"));

    expect(r).toEqual({ status: 409, cuerpo: { error: "ronda_llena" }, seleccionar: null });
  });
});
