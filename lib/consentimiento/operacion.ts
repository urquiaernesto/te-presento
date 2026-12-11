import type { Db } from "@/lib/db/tipos";
import { obtenerVista } from "@/lib/estado/obtener";
import { esDecision, responder } from "./responder";

export interface RespuestaHttp {
  status: number;
  cuerpo: unknown;
}

/**
 * Dueño #4. Lógica de POST /api/respuesta sin Next: recibe el token de la cookie (o null) y el cuerpo ya
 * parseado. Devuelve el status y el JSON exacto que recibe el teléfono.
 */
export async function atenderRespuesta(db: Db, token: string | null, cuerpo: unknown): Promise<RespuestaHttp> {
  if (!token) return { status: 401, cuerpo: { error: "sin_sesion" } };
  const decision = cuerpo !== null && typeof cuerpo === "object" ? (cuerpo as { decision?: unknown }).decision : undefined;
  if (!esDecision(decision)) return { status: 400, cuerpo: { error: "decision_invalida" } };

  const r = await responder(db, token, decision);
  if (r.resultado === "no_invitado") return { status: 403, cuerpo: { error: "no_invitado" } };
  return { status: 200, cuerpo: await obtenerVista(db, token) };
}
