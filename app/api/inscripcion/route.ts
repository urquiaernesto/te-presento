import { json } from "@/lib/http";

export const dynamic = "force-dynamic";

/**
 * Dueño #2. POST /api/inscripcion  body: { nombre, ubicacion, oferta, necesidad }
 * Pasos: validarInscripcion -> obtenerOCrearToken -> registrar(db, token, datos)
 *   - ronda_llena -> 409 { error: "ronda_llena" }
 *   - datos inválidos -> 400 { error: "datos_invalidos", campos: string[] }
 *   - debe_seleccionar -> after(() => ejecutarSeleccion(db, ronda_id).catch(console.error))
 *   - 200 -> obtenerVista(db, token)
 */
export async function POST() {
  return json({ error: "no_implementado" }, 501);
}
