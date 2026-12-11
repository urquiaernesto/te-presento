import type { VistaParticipante } from "@/lib/estado/tipos";

/** Dueño #4. Nombre de pila y ubicación de la contraparte + motivo. */
export function PantallaPresentada({ vista }: { vista: Extract<VistaParticipante, { vista: "presentada" }> }) {
  const { nombre, ubicacion } = vista.contraparte;
  return (
    <section aria-live="polite">
      <h2>¡Las dos personas aceptaron!</h2>
      <p>
        Buscá a <strong>{nombre}</strong> en <strong>{ubicacion}</strong>.
      </p>
      <p className="apagado">Para empezar la conversación: {vista.motivo}</p>
    </section>
  );
}
