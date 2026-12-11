import type { Db } from "@/lib/db/tipos";
import { proyectarEstado } from "./proyectar";
import type { EstadoCrudo, VistaParticipante } from "./tipos";

/** Vista del participante de esta sesión en la ronda actual. */
export async function obtenerVista(db: Db, token: string | null): Promise<VistaParticipante> {
  if (!token) return { vista: "sin_inscripcion" };
  const crudo = await db.rpc<EstadoCrudo>("leer_estado", { p_token: token });
  return proyectarEstado(crudo);
}
