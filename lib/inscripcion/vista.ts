import type { EstadoCrudo, VistaParticipante } from "@/lib/estado/tipos";

/**
 * Dueño #2. Proyección para rondas 'esperando' | 'seleccionando' | 'error_seleccion' | 'sin_coincidencia'
 * de un participante inscrito. Devuelve "esperando" (fase según estado; error_seleccion se ve
 * como "seleccionando") o "cerrada_sin_coincidencia".
 */
export function vistaInscripcion(crudo: EstadoCrudo): VistaParticipante {
  void crudo;
  throw new Error("not implemented: vistaInscripcion (#2)");
}
