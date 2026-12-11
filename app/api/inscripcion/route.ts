import { after } from "next/server";
import { obtenerDb } from "@/lib/db";
import { json } from "@/lib/http";
import { inscribir } from "@/lib/inscripcion/inscribir";
import { ejecutarSeleccion } from "@/lib/matching/ejecutar";
import { obtenerOCrearToken } from "@/lib/sesion";

export const dynamic = "force-dynamic";
/** La selección corre en after() dentro de este plazo; el modelo se corta a los 35 s (TIMEOUT_MODELO_MS). */
export const maxDuration = 60;

/**
 * Dueño #2. POST /api/inscripcion  body: { nombre, ubicacion, oferta, necesidad }
 * 200 VistaParticipante · 400 { error: "datos_invalidos", campos } · 409 { error: "ronda_llena" }.
 * Si esta inscripción completó el cupo, la selección corre después de responder.
 */
export async function POST(req: Request) {
  const cuerpo: unknown = await req.json().catch(() => null);
  const db = obtenerDb();
  const r = await inscribir(db, cuerpo, obtenerOCrearToken);
  const rondaId = r.seleccionar;
  if (rondaId) {
    after(() => ejecutarSeleccion(db, rondaId).catch((e) => console.error("selección fallida", rondaId, e)));
  }
  return json(r.cuerpo, r.status);
}
