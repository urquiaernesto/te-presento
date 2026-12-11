import type { VistaParticipante } from "@/lib/estado/tipos";

/** Dueño #2. "Estás inscrito, esperamos a N de 5" / "Buscando una coincidencia…". */
export function PantallaEspera({ vista }: { vista: Extract<VistaParticipante, { vista: "esperando" }> }) {
  return <p className="apagado">Pendiente (#2): espera ({vista.inscritos}/{vista.cupo}, {vista.fase}).</p>;
}
