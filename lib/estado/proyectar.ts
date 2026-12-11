import { vistaInscripcion } from "@/lib/inscripcion/vista";
import { vistaConsentimiento } from "@/lib/consentimiento/vista";
import type { EstadoCrudo, VistaParticipante } from "./tipos";

/** Despacha por estado de ronda. Base: no editar; cada ticket edita su propia función de vista. */
export function proyectarEstado(crudo: EstadoCrudo): VistaParticipante {
  if (!crudo.ronda || !crudo.participante) return { vista: "sin_inscripcion" };
  switch (crudo.ronda.estado) {
    case "esperando":
    case "seleccionando":
    case "error_seleccion":
    case "sin_coincidencia":
      return vistaInscripcion(crudo);
    case "propuesta":
    case "presentada":
    case "cerrada":
      return vistaConsentimiento(crudo);
  }
}
