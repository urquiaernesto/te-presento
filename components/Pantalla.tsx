"use client";

import { useCallback, useEffect, useState } from "react";
import { consultarEstado } from "@/lib/cliente/api";
import { debeConsultar, INTERVALO_CONSULTA_MS } from "@/lib/cliente/consulta";
import type { VistaParticipante } from "@/lib/estado/tipos";
import { Marco } from "./Marco";
import { FormularioInscripcion } from "./inscripcion/FormularioInscripcion";
import { PantallaEspera } from "./inscripcion/PantallaEspera";
import { PantallaSinCoincidencia } from "./inscripcion/PantallaSinCoincidencia";
import { PantallaInvitacion } from "./consentimiento/PantallaInvitacion";
import { PantallaPresentada } from "./consentimiento/PantallaPresentada";
import { PantallaCierre } from "./consentimiento/PantallaCierre";

/** Base. Carga la vista, consulta cada 3 s mientras hay algo pendiente (lib/cliente/consulta.ts) y elige la pantalla. */
export function Pantalla() {
  const [vista, setVista] = useState<VistaParticipante | null>(null);
  const [fallo, setFallo] = useState(false);

  const refrescar = useCallback(async () => {
    const r = await consultarEstado().catch(() => null);
    if (r?.ok) {
      setVista(r.vista);
      setFallo(false);
    } else {
      setFallo(true);
    }
  }, []);

  useEffect(() => {
    void refrescar();
  }, [refrescar]);

  // Mientras algo está pendiente (o la primera carga falló) consulta cada 3 s; en un estado final, para.
  const consultar = debeConsultar(vista);
  useEffect(() => {
    if (!consultar) return;
    const id = setInterval(() => void refrescar(), INTERVALO_CONSULTA_MS);
    return () => clearInterval(id);
  }, [consultar, refrescar]);

  return (
    <Marco>
      {fallo && <p className="error">No pudimos conectar. Seguimos intentando…</p>}
      {vista === null ? (
        <p className="apagado">Cargando…</p>
      ) : (
        <Vista vista={vista} onVista={setVista} />
      )}
    </Marco>
  );
}

function Vista({ vista, onVista }: { vista: VistaParticipante; onVista: (v: VistaParticipante) => void }) {
  switch (vista.vista) {
    case "sin_inscripcion":
      return <FormularioInscripcion onVista={onVista} />;
    case "esperando":
      return <PantallaEspera vista={vista} />;
    case "cerrada_sin_coincidencia":
      return <PantallaSinCoincidencia />;
    case "invitada":
    case "aceptaste_esperando":
      return <PantallaInvitacion vista={vista} onVista={onVista} />;
    case "presentada":
      return <PantallaPresentada vista={vista} />;
    case "cerrada_sin_invitacion":
    case "cerrada_rechazo":
      return <PantallaCierre vista={vista} />;
  }
}
