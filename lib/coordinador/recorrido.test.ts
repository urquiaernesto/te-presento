import { describe, expect, it } from "vitest";
import { atenderRespuesta } from "@/lib/consentimiento/operacion";
import type { Db } from "@/lib/db/tipos";
import { obtenerVista } from "@/lib/estado/obtener";
import { inscribir } from "@/lib/inscripcion/inscribir";
import { ejecutarSeleccion } from "@/lib/matching/ejecutar";
import type { ClienteModelo } from "@/lib/matching/tipos";
import { crearDbPrueba } from "@/test/db";
import { atenderNuevaRonda, atenderReintento } from "./operacion";

/**
 * Recorrido del ticket #5 con las mismas funciones que usan las rutas: ronda limpia del coordinador,
 * cinco sesiones independientes, selección, respuestas y reintento. El modelo es falso.
 */
const TOKEN = "token-del-coordinador";
const BIEN = `Bearer ${TOKEN}`;
const SESIONES = ["s0", "s1", "s2", "s3", "s4"];
const PERSONAS = [
  { nombre: "Ana", ubicacion: "Mesa 3", oferta: "Automatizo cobros para pymes", necesidad: "Un diseñador web" },
  { nombre: "Beto", ubicacion: "Barra", oferta: "Clases de guitarra", necesidad: "Pierdo los viernes persiguiendo facturas" },
  { nombre: "Caro", ubicacion: "Patio", oferta: "Fotografía de producto", necesidad: "Mentoría en ventas" },
  { nombre: "Dani", ubicacion: "Entrada", oferta: "Traducción al inglés", necesidad: "Un local para eventos" },
  { nombre: "Eli", ubicacion: "Escenario", oferta: "Reparo bicicletas", necesidad: "Aprender Excel" },
];
const MOTIVO = "Automatizar cobros te devuelve los viernes que hoy perdés persiguiendo facturas.";

/** Modelo falso que une a quien ofrece cobros con quien persigue facturas, buscándolos por texto. */
const modeloCobros: ClienteModelo = {
  async completar({ prompt }) {
    const lista = JSON.parse(prompt.slice(prompt.indexOf("["), prompt.lastIndexOf("]") + 1)) as { id: string; oferta: string; necesidad: string }[];
    const a = lista.find((p) => p.oferta.includes("cobros"))!.id;
    const b = lista.find((p) => p.necesidad.includes("facturas"))!.id;
    return JSON.stringify({ resultado: "coincidencia", oferta_de: a, necesidad_de: b, motivo: MOTIVO });
  },
};
const modeloSinCoincidencia: ClienteModelo = {
  async completar() {
    return JSON.stringify({ resultado: "sin_coincidencia", oferta_de: null, necesidad_de: null, motivo: null });
  },
};
const modeloCaido: ClienteModelo = {
  async completar() {
    throw new Error("503 del proveedor");
  },
};

/** Ronda limpia y cinco inscripciones; devuelve cuántas reservaron la selección y la ronda. */
async function rondaDeCinco() {
  const { db } = await crearDbPrueba();
  const nueva = await atenderNuevaRonda(db, { authorization: BIEN, token: TOKEN });
  const ronda = (nueva.cuerpo as { ronda_id: string }).ronda_id;
  const reservas: (string | null)[] = [];
  for (const [i, s] of SESIONES.entries()) {
    const r = await inscribir(db, PERSONAS[i], async () => s);
    expect(r.status).toBe(200);
    reservas.push(r.seleccionar);
  }
  return { db, ronda, reservas };
}

const vistas = (db: Db) => Promise.all(SESIONES.map((s) => obtenerVista(db, s)));

describe("recorrido #5: de la quinta inscripción a una única presentación", () => {
  it("solo la quinta inscripción dispara la selección; mientras tanto los cinco esperan (consultan)", async () => {
    const { db, ronda, reservas } = await rondaDeCinco();

    expect(reservas).toEqual([null, null, null, null, ronda]);
    // Reenviar la quinta inscripción no reserva otra selección.
    expect((await inscribir(db, PERSONAS[4], async () => "s4")).seleccionar).toBeNull();
    expect(await vistas(db)).toEqual(SESIONES.map(() => ({ vista: "esperando", fase: "seleccionando", inscritos: 5, cupo: 5 })));
  });

  it("ante una coincidencia invita solo a la pareja; dos sí revelan nombre y ubicación solo a ella", async () => {
    const { db, ronda } = await rondaDeCinco();
    await ejecutarSeleccion(db, ronda, modeloCobros);

    const invitadas = { vista: "invitada", motivo: MOTIVO };
    const cerrada = { vista: "cerrada_sin_invitacion" };
    expect(await vistas(db)).toEqual([invitadas, invitadas, cerrada, cerrada, cerrada]);

    // Un sí (dos toques): sigue esperando y nadie ve una contraparte.
    await atenderRespuesta(db, "s0", { decision: "acepta" });
    await atenderRespuesta(db, "s0", { decision: "acepta" });
    const conUnSi = await vistas(db);
    expect(conUnSi[0]).toEqual({ vista: "aceptaste_esperando", motivo: MOTIVO });
    for (const v of conUnSi) {
      expect(JSON.stringify(v)).not.toMatch(/Ana|Beto|Mesa 3|Barra|contraparte/);
    }

    // Dos sí: cada integrante ve a la otra persona; los otros tres conservan el cierre.
    await atenderRespuesta(db, "s1", { decision: "acepta" });
    expect(await vistas(db)).toEqual([
      { vista: "presentada", motivo: MOTIVO, contraparte: { nombre: "Beto", ubicacion: "Barra" } },
      { vista: "presentada", motivo: MOTIVO, contraparte: { nombre: "Ana", ubicacion: "Mesa 3" } },
      cerrada, cerrada, cerrada,
    ]);
  });

  it("un rechazo cierra la ronda sin revelar identidades", async () => {
    const { db, ronda } = await rondaDeCinco();
    await ejecutarSeleccion(db, ronda, modeloCobros);

    await atenderRespuesta(db, "s0", { decision: "acepta" });
    await atenderRespuesta(db, "s1", { decision: "declina" });

    const finales = await vistas(db);
    expect(finales.slice(0, 2)).toEqual([{ vista: "cerrada_rechazo" }, { vista: "cerrada_rechazo" }]);
    for (const v of finales) expect(JSON.stringify(v)).not.toMatch(/Ana|Beto|Mesa 3|Barra|contraparte/);
  });

  it("ante una selección vacía la ronda cierra para los cinco", async () => {
    const { db, ronda } = await rondaDeCinco();

    expect(await ejecutarSeleccion(db, ronda, modeloSinCoincidencia)).toEqual({ aplicado: true, estado: "sin_coincidencia" });
    expect(await vistas(db)).toEqual(SESIONES.map(() => ({ vista: "cerrada_sin_coincidencia" })));
  });

  it("tras una falla del proveedor el reintento conserva las inscripciones y publica una sola propuesta", async () => {
    const { db, ronda } = await rondaDeCinco();
    expect(await ejecutarSeleccion(db, ronda, modeloCaido)).toEqual({ aplicado: true, estado: "error_seleccion" });
    // El error no se confunde con «sin coincidencia»: los cinco siguen esperando.
    expect(await vistas(db)).toEqual(SESIONES.map(() => ({ vista: "esperando", fase: "seleccionando", inscritos: 5, cupo: 5 })));

    const [r1, r2] = await Promise.all([
      atenderReintento(db, { authorization: BIEN, token: TOKEN, cuerpo: null, modelo: modeloCobros }),
      atenderReintento(db, { authorization: BIEN, token: TOKEN, cuerpo: null, modelo: modeloCobros }),
    ]);

    expect([r1.cuerpo, r2.cuerpo]).toContainEqual({ reservada: true, estado: "propuesta" });
    // El otro no reserva: ve la selección en curso (o ya terminada) y no consulta al modelo.
    expect([r1.cuerpo, r2.cuerpo].filter((c) => (c as { reservada: boolean }).reservada)).toHaveLength(1);
    expect((await vistas(db)).filter((v) => v.vista === "invitada")).toHaveLength(2);
  });
});
