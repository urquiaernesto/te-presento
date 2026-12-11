"use client";

import type { VistaParticipante } from "@/lib/estado/tipos";

/** Dueño #2. Nombre de pila, ubicación, oferta, necesidad -> inscribirme() de lib/cliente/api. 409 = ronda llena. */
export function FormularioInscripcion({ onVista }: { onVista: (v: VistaParticipante) => void }) {
  void onVista;
  return <p className="apagado">Pendiente (#2): formulario de inscripción.</p>;
}
