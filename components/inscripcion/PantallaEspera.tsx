import type { VistaParticipante } from "@/lib/estado/tipos";

/** Dueño #2. "Estás inscrito, esperamos a N de 5" / "Buscando una coincidencia…". */
export function PantallaEspera({ vista }: { vista: Extract<VistaParticipante, { vista: "esperando" }> }) {
  if (vista.fase === "seleccionando") {
    return (
      <section aria-live="polite">
        <h2>Ya están las {vista.cupo} personas</h2>
        <p>Estamos buscando la coincidencia más clara entre ofertas y necesidades. No cierres esta página.</p>
      </section>
    );
  }
  const faltan = vista.cupo - vista.inscritos;
  return (
    <section aria-live="polite">
      <h2>Tu inscripción está lista</h2>
      <p>
        Van {vista.inscritos} de {vista.cupo}. {faltan === 1 ? "Falta una persona" : `Faltan ${faltan} personas`} para buscar
        una coincidencia.
      </p>
      <p className="apagado">Podés recargar la página: conservás tu lugar.</p>
    </section>
  );
}
