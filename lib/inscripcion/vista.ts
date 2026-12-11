import type { EstadoCrudo, VistaParticipante } from "@/lib/estado/tipos";

/**
 * Dueño #2. Proyección para rondas 'esperando' | 'seleccionando' | 'error_seleccion' | 'sin_coincidencia'
 * de un participante inscrito. Devuelve "esperando" (fase según estado; error_seleccion se ve
 * como "seleccionando") o "cerrada_sin_coincidencia".
 */
export function vistaInscripcion(crudo: EstadoCrudo): VistaParticipante {
  const ronda = crudo.ronda;
  if (!ronda) return { vista: "sin_inscripcion" };
  if (ronda.estado === "sin_coincidencia") return { vista: "cerrada_sin_coincidencia" };
  const fase = ronda.estado === "esperando" ? "inscripciones" : "seleccionando";
  return { vista: "esperando", fase, inscritos: ronda.inscritos, cupo: ronda.cupo };
}
