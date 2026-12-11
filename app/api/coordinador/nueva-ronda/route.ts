import { json } from "@/lib/http";

export const dynamic = "force-dynamic";

/**
 * Dueño #5 (integración). POST /api/coordinador/nueva-ronda
 * Header: Authorization: Bearer $COORDINATOR_TOKEN -> rpc nueva_ronda() -> 200 { ronda_id: string }
 */
export async function POST() {
  return json({ error: "no_implementado" }, 501);
}
