import { json } from "@/lib/http";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/**
 * Dueño #5 (integración). POST /api/coordinador/reintentar
 * Header: Authorization: Bearer $COORDINATOR_TOKEN  (si no coincide -> 401 { error: "no_autorizado" })
 * Body opcional: { ronda_id?: string } (por defecto la ronda actual: rpc ronda_actual_id)
 * Pasos: reservar_reintento(ronda_id) -> si true, await ejecutarSeleccion(db, ronda_id)
 * 200 { reservada: boolean, estado: EstadoRonda }
 */
export async function POST() {
  return json({ error: "no_implementado" }, 501);
}
