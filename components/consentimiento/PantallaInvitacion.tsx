"use client";

import type { VistaParticipante } from "@/lib/estado/tipos";

/** Dueño #4. Motivo + Aceptar/Declinar (responderInvitacion de lib/cliente/api); o "aceptaste, falta la otra persona". */
export function PantallaInvitacion({
  vista,
  onVista,
}: {
  vista: Extract<VistaParticipante, { vista: "invitada" | "aceptaste_esperando" }>;
  onVista: (v: VistaParticipante) => void;
}) {
  void onVista;
  return <p className="apagado">Pendiente (#4): {vista.vista} — {vista.motivo}</p>;
}
