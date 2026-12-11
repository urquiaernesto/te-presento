import { obtenerDb } from "@/lib/db";
import { atenderRespuesta } from "@/lib/consentimiento/operacion";
import { json } from "@/lib/http";
import { leerToken } from "@/lib/sesion";

export const dynamic = "force-dynamic";

/**
 * Dueño #4. POST /api/respuesta  body: { decision: "acepta" | "declina" }
 * 401 { error: "sin_sesion" } · 400 { error: "decision_invalida" } · 403 { error: "no_invitado" } · 200 VistaParticipante.
 * La lógica vive en lib/consentimiento/operacion.ts (probada sin Next).
 */
export async function POST(req: Request) {
  const cuerpo: unknown = await req.json().catch(() => null);
  const r = await atenderRespuesta(obtenerDb(), await leerToken(), cuerpo);
  return json(r.cuerpo, r.status);
}
