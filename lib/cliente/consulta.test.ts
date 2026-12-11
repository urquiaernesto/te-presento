import { describe, expect, it } from "vitest";
import type { VistaParticipante } from "@/lib/estado/tipos";
import { debeConsultar, INTERVALO_CONSULTA_MS } from "./consulta";

/** Tabla «Consulta c/3 s» de docs/CONTRATO.md §5. */
const CASOS: [VistaParticipante, boolean][] = [
  [{ vista: "sin_inscripcion" }, false],
  [{ vista: "esperando", fase: "inscripciones", inscritos: 4, cupo: 5 }, true],
  [{ vista: "esperando", fase: "seleccionando", inscritos: 5, cupo: 5 }, true],
  [{ vista: "cerrada_sin_coincidencia" }, false],
  [{ vista: "cerrada_sin_invitacion" }, false],
  [{ vista: "invitada", motivo: "m" }, true],
  [{ vista: "aceptaste_esperando", motivo: "m" }, true],
  [{ vista: "presentada", motivo: "m", contraparte: { nombre: "Ana", ubicacion: "Mesa 3" } }, false],
  [{ vista: "cerrada_rechazo" }, false],
];

describe("consulta del teléfono", () => {
  it("cada tres segundos", () => {
    expect(INTERVALO_CONSULTA_MS).toBe(3000);
  });

  it.each(CASOS)("%o → consulta: %s", (vista, esperado) => {
    expect(debeConsultar(vista)).toBe(esperado);
  });

  it("sigue intentando si todavía no pudo leer el estado", () => {
    expect(debeConsultar(null)).toBe(true);
  });
});
