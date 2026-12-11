import type { Db } from "@/lib/db/tipos";
import { obtenerVista } from "@/lib/estado/obtener";
import { registrar, validarInscripcion } from "./registrar";

/** Respuesta HTTP de la inscripción y, si esta llamada reservó la selección, la ronda a seleccionar. */
export interface ResultadoInscribir {
  status: 200 | 400 | 409;
  cuerpo: unknown;
  seleccionar: string | null;
}

/**
 * Dueño #2. Lógica de POST /api/inscripcion sin Next: valida, obtiene (o crea) la sesión solo
 * si los datos son válidos, registra y devuelve la vista de la sesión.
 */
export async function inscribir(db: Db, cuerpo: unknown, obtenerToken: () => Promise<string>): Promise<ResultadoInscribir> {
  const validacion = validarInscripcion(cuerpo);
  if (!validacion.ok) {
    return { status: 400, cuerpo: { error: "datos_invalidos", campos: validacion.campos }, seleccionar: null };
  }
  const token = await obtenerToken();
  const r = await registrar(db, token, validacion.datos);
  if (r.resultado === "ronda_llena") return { status: 409, cuerpo: { error: "ronda_llena" }, seleccionar: null };
  return {
    status: 200,
    cuerpo: await obtenerVista(db, token),
    seleccionar: r.debe_seleccionar ? r.ronda_id : null,
  };
}
