import type { ClienteModelo, ParticipanteSeleccion, ResultadoCoincidencia } from "./tipos";

/**
 * Dueño #3. Función pura respecto a la base: nunca lanza; convierte fallos en { type: "error" }.
 * Valida que a/b sean distintos y estén en `participantes`, y que reason no esté vacío.
 */
export async function elegirCoincidencia(
  participantes: ParticipanteSeleccion[],
  modelo: ClienteModelo,
): Promise<ResultadoCoincidencia> {
  void participantes; void modelo;
  throw new Error("not implemented: elegirCoincidencia (#3)");
}
