import type { VistaParticipante } from "@/lib/estado/tipos";

/** Dueño #4. Nombre de pila y ubicación de la contraparte + motivo. */
export function PantallaPresentada({ vista }: { vista: Extract<VistaParticipante, { vista: "presentada" }> }) {
  return <p className="apagado">Pendiente (#4): presentada con {vista.contraparte.nombre}.</p>;
}
