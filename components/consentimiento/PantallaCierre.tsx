import type { VistaParticipante } from "@/lib/estado/tipos";

/** Dueño #4. Cierre para no invitados y cierre por rechazo. */
export function PantallaCierre({
  vista,
}: {
  vista: Extract<VistaParticipante, { vista: "cerrada_sin_invitacion" | "cerrada_rechazo" }>;
}) {
  return <p className="apagado">Pendiente (#4): {vista.vista}.</p>;
}
