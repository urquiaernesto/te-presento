"use client";

import { useState } from "react";
import { responderInvitacion } from "@/lib/cliente/api";
import type { Decision, VistaParticipante } from "@/lib/estado/tipos";

/** Dueño #4. Motivo + Aceptar/Declinar; o "aceptaste, falta la otra persona". */
export function PantallaInvitacion({
  vista,
  onVista,
}: {
  vista: Extract<VistaParticipante, { vista: "invitada" | "aceptaste_esperando" }>;
  onVista: (v: VistaParticipante) => void;
}) {
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function enviar(decision: Decision) {
    if (enviando) return;
    setEnviando(true);
    setError(null);
    const r = await responderInvitacion(decision).catch(() => null);
    if (r?.ok) {
      onVista(r.vista);
    } else {
      setError(
        r?.status === 403
          ? "Esta invitación no es para esta sesión."
          : "No pudimos enviar tu respuesta. Probá de nuevo.",
      );
    }
    setEnviando(false);
  }

  if (vista.vista === "aceptaste_esperando") {
    return (
      <section aria-live="polite">
        <h2>Aceptaste</h2>
        <p>Esperamos la respuesta de la otra persona. Cuando acepte, te mostramos su nombre y dónde encontrarla.</p>
        <p className="apagado">Por qué tendría sentido conversar: {vista.motivo}</p>
      </section>
    );
  }

  return (
    <section>
      <h2>Te proponemos una conversación</h2>
      <p>{vista.motivo}</p>
      <p className="apagado">
        Si las dos personas aceptan, cada una verá el nombre de pila y la ubicación de la otra. Si declinás, la
        ronda termina sin compartir datos.
      </p>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      <button type="button" disabled={enviando} onClick={() => void enviar("acepta")}>
        {enviando ? "Enviando…" : "Acepto conversar"}
      </button>
      <button type="button" className="secundario" disabled={enviando} onClick={() => void enviar("declina")}>
        Declinar
      </button>
    </section>
  );
}
