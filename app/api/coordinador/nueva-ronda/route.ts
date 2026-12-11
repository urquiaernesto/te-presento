import { atenderNuevaRonda } from "@/lib/coordinador/operacion";
import { obtenerDb } from "@/lib/db";
import { json } from "@/lib/http";

export const dynamic = "force-dynamic";

/**
 * Dueño #5 (integración). POST /api/coordinador/nueva-ronda
 * Header: Authorization: Bearer $COORDINATOR_TOKEN → 200 { ronda_id } · 401 { error: "no_autorizado" }.
 * La lógica vive en lib/coordinador/operacion.ts (probada sin Next).
 */
export async function POST(req: Request) {
  const r = await atenderNuevaRonda(obtenerDb(), {
    authorization: req.headers.get("authorization"),
    token: process.env.COORDINATOR_TOKEN,
  });
  return json(r.cuerpo, r.status);
}
