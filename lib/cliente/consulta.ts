import { VISTAS_CON_CONSULTA, type VistaParticipante } from "@/lib/estado/tipos";

export const INTERVALO_CONSULTA_MS = 3000;

/**
 * El teléfono consulta GET /api/estado cada INTERVALO_CONSULTA_MS mientras algo está pendiente, y para en un
 * estado final. `null` = todavía no pudo leer su estado (primera carga fallida): sigue intentando.
 */
export function debeConsultar(vista: VistaParticipante | null): boolean {
  return vista === null || VISTAS_CON_CONSULTA.includes(vista.vista);
}
