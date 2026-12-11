import type { VistaParticipante } from "@/lib/estado/tipos";

/** Dueño #4. Cierre para no invitados y cierre por rechazo. */
export function PantallaCierre({
  vista,
}: {
  vista: Extract<VistaParticipante, { vista: "cerrada_sin_invitacion" | "cerrada_rechazo" }>;
}) {
  if (vista.vista === "cerrada_rechazo") {
    return (
      <section>
        <h2>La ronda terminó</h2>
        <p>La invitación no se concretó y no se compartieron nombres ni ubicaciones.</p>
        <p className="apagado">Gracias por participar. Podés volver al encuentro.</p>
      </section>
    );
  }
  return (
    <section>
      <h2>Tu participación terminó</h2>
      <p>Esta vez no recibiste una propuesta de conversación.</p>
      <p className="apagado">Gracias por participar. Podés volver al encuentro.</p>
    </section>
  );
}
