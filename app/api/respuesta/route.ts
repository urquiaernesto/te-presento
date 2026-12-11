import { json } from "@/lib/http";

export const dynamic = "force-dynamic";

/**
 * Dueño #4. POST /api/respuesta  body: { decision: "acepta" | "declina" }
 * Pasos: leerToken (sin token -> 401 { error: "sin_sesion" }) -> esDecision (si no, 400 { error: "decision_invalida" })
 *   -> responder(db, token, decision) (no_invitado -> 403 { error: "no_invitado" }) -> 200 obtenerVista(db, token)
 */
export async function POST() {
  return json({ error: "no_implementado" }, 501);
}
