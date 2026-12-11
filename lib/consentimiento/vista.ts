import type { EstadoCrudo, VistaParticipante } from "@/lib/estado/tipos";

/**
 * Dueño #4. Proyección para rondas 'propuesta' | 'presentada' | 'cerrada'.
 * - No invitado -> "cerrada_sin_invitacion" (en cualquiera de los tres estados).
 * - Invitado: 'propuesta' sin decisión propia -> "invitada"; con 'acepta' -> "aceptaste_esperando";
 *   'presentada' -> "presentada" (usa crudo.contraparte); 'cerrada' -> "cerrada_rechazo".
 * Nunca copiar nombre/ubicación fuera de "presentada".
 */
export function vistaConsentimiento(crudo: EstadoCrudo): VistaParticipante {
  const { ronda, participante, propuesta } = crudo;
  const yo = participante?.id;
  if (!ronda || !yo || !propuesta || (yo !== propuesta.participante_a && yo !== propuesta.participante_b)) {
    return { vista: "cerrada_sin_invitacion" };
  }
  if (ronda.estado === "cerrada") return { vista: "cerrada_rechazo" };
  const motivo = propuesta.motivo;
  if (ronda.estado === "presentada" && crudo.contraparte) {
    // Copia explícita: solo nombre de pila y ubicación, nada más del crudo.
    const { nombre, ubicacion } = crudo.contraparte;
    return { vista: "presentada", motivo, contraparte: { nombre, ubicacion } };
  }
  if (propuesta.decisiones[yo] === "acepta") return { vista: "aceptaste_esperando", motivo };
  return { vista: "invitada", motivo };
}
