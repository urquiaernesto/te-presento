import type { EstadoCrudo, VistaParticipante } from "@/lib/estado/tipos";

/**
 * Dueño #4. Proyección para rondas 'propuesta' | 'presentada' | 'cerrada'.
 * - No invitado -> "cerrada_sin_invitacion" (en cualquiera de los tres estados).
 * - Invitado: 'propuesta' sin decisión propia -> "invitada"; con 'acepta' -> "aceptaste_esperando";
 *   'presentada' -> "presentada" (usa crudo.contraparte); 'cerrada' -> "cerrada_rechazo".
 * Nunca copiar nombre/ubicación fuera de "presentada".
 */
export function vistaConsentimiento(crudo: EstadoCrudo): VistaParticipante {
  void crudo;
  throw new Error("not implemented: vistaConsentimiento (#4)");
}
