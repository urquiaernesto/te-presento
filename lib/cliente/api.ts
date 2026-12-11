import type { DatosInscripcion } from "@/lib/inscripcion/registrar";
import type { Decision, VistaParticipante } from "@/lib/estado/tipos";

/** Helpers de navegador para las pantallas. Base. */
export type RespuestaApi =
  | { ok: true; vista: VistaParticipante }
  | { ok: false; status: number; error: string; campos?: string[] };

async function llamar(url: string, init?: RequestInit): Promise<RespuestaApi> {
  const res = await fetch(url, { cache: "no-store", ...init });
  const cuerpo = await res.json().catch(() => ({ error: "respuesta_invalida" }));
  if (!res.ok) return { ok: false, status: res.status, error: cuerpo.error ?? "error", campos: cuerpo.campos };
  return { ok: true, vista: cuerpo as VistaParticipante };
}

export const consultarEstado = () => llamar("/api/estado");

export const inscribirme = (datos: DatosInscripcion) =>
  llamar("/api/inscripcion", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(datos),
  });

export const responderInvitacion = (decision: Decision) =>
  llamar("/api/respuesta", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ decision }),
  });
