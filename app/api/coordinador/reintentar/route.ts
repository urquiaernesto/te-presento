import { atenderReintento } from "@/lib/coordinador/operacion";
import { obtenerDb } from "@/lib/db";
import { json } from "@/lib/http";

export const dynamic = "force-dynamic";
/** Corre una selección completa; el modelo se corta a los 35 s (TIMEOUT_MODELO_MS). */
export const maxDuration = 60;

/**
 * Dueño #5 (integración). POST /api/coordinador/reintentar
 * Header: Authorization: Bearer $COORDINATOR_TOKEN · body opcional { ronda_id } (por defecto la ronda actual).
 * 200 { reservada, estado } · 400 { error: "ronda_invalida" } · 401 { error: "no_autorizado" } · 404 { error: "ronda_inexistente" }.
 * Ejecuta como máximo una selección (reservar_reintento). La lógica vive en lib/coordinador/operacion.ts.
 */
export async function POST(req: Request) {
  const cuerpo: unknown = await req.json().catch(() => null);
  const r = await atenderReintento(obtenerDb(), {
    authorization: req.headers.get("authorization"),
    token: process.env.COORDINATOR_TOKEN,
    cuerpo,
  });
  return json(r.cuerpo, r.status);
}
