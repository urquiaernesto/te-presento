import { describe, expect, it } from "vitest";
import { crearDbPrueba } from "@/test/db";
import { ejecutarSeleccion } from "./ejecutar";
import { PERSONAS, prepararRonda } from "./ronda-de-prueba";
import type { ClienteModelo } from "./tipos";

/** Modelo falso: `responder` recibe el prompt y devuelve el texto (o lanza). */
function modeloFalso(responder: (prompt: string) => string) {
  const enviados: string[] = [];
  const modelo: ClienteModelo = {
    async completar({ system, prompt }) {
      enviados.push(system + "\n" + prompt);
      return responder(prompt);
    },
  };
  return { modelo, enviados };
}

const coincidencia = (a: string, b: string, motivo: string) =>
  JSON.stringify({ resultado: "coincidencia", oferta_de: a, necesidad_de: b, motivo });

describe("ejecutarSeleccion", () => {
  it("lee la ronda, consulta al modelo sin nombres ni ubicaciones y guarda la propuesta", async () => {
    const { db, pg } = await crearDbPrueba();
    const { ronda, ids } = await prepararRonda(pg);
    const { modelo, enviados } = modeloFalso(() =>
      coincidencia(ids[0], ids[1], "Su automatización de cobros te devuelve los viernes."),
    );

    const r = await ejecutarSeleccion(db, ronda, modelo);

    expect(r).toEqual({ aplicado: true, estado: "propuesta" });
    expect(enviados).toHaveLength(1);
    for (const p of PERSONAS) {
      expect(enviados[0]).toContain(p.oferta);
      expect(enviados[0]).not.toContain(p.nombre);
      expect(enviados[0]).not.toContain(p.ubicacion);
    }
    const crudo = await db.rpc<{ propuesta: { motivo: string } }>("leer_estado", { p_token: "token-0" });
    expect(crudo.propuesta.motivo).toBe("Su automatización de cobros te devuelve los viernes.");
  });

  it("cierra sin coincidencia cuando el modelo no encuentra una", async () => {
    const { db, pg } = await crearDbPrueba();
    const { ronda } = await prepararRonda(pg);
    const { modelo } = modeloFalso(() =>
      JSON.stringify({ resultado: "sin_coincidencia", oferta_de: null, necesidad_de: null, motivo: null }),
    );

    expect(await ejecutarSeleccion(db, ronda, modelo)).toEqual({ aplicado: true, estado: "sin_coincidencia" });
  });

  it("una respuesta con ids inventados deja la ronda en error, no sin coincidencia", async () => {
    const { db, pg } = await crearDbPrueba();
    const { ronda, ids } = await prepararRonda(pg);
    const { modelo } = modeloFalso(() => coincidencia(ids[0], "P2", "Motivo."));

    expect(await ejecutarSeleccion(db, ronda, modelo)).toEqual({ aplicado: true, estado: "error_seleccion" });
  });

  it("tras una falla del proveedor, el reintento reservado completa una sola selección", async () => {
    const { db, pg } = await crearDbPrueba();
    const { ronda, ids } = await prepararRonda(pg);
    const caido = modeloFalso(() => {
      throw new Error("timeout");
    });

    expect(await ejecutarSeleccion(db, ronda, caido.modelo)).toEqual({ aplicado: true, estado: "error_seleccion" });

    expect(await db.rpc("reservar_reintento", { p_ronda_id: ronda })).toBe(true);
    const sano = modeloFalso(() => coincidencia(ids[0], ids[1], "Sus cobros resuelven tus facturas."));
    expect(await ejecutarSeleccion(db, ronda, sano.modelo)).toEqual({ aplicado: true, estado: "propuesta" });

    // Una ejecución tardía sobre la misma ronda no consulta al modelo ni cambia nada.
    const tardio = modeloFalso(() => coincidencia(ids[2], ids[3], "Otra."));
    expect(await ejecutarSeleccion(db, ronda, tardio.modelo)).toEqual({ aplicado: false, estado: "propuesta" });
    expect(tardio.enviados).toHaveLength(0);
  });
});
