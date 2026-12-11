import { obtenerDb } from "@/lib/db";
import { obtenerVista } from "@/lib/estado/obtener";
import { json } from "@/lib/http";
import { leerToken } from "@/lib/sesion";

export const dynamic = "force-dynamic";

/** GET /api/estado -> VistaParticipante. Base (no editar). */
export async function GET() {
  return json(await obtenerVista(obtenerDb(), await leerToken()));
}
