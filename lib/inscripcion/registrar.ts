import type { Db } from "@/lib/db/tipos";

/** Dueño #2. */
export interface DatosInscripcion {
  nombre: string;
  ubicacion: string;
  oferta: string;
  necesidad: string;
}

export type ResultadoRegistro =
  | { resultado: "inscrito"; participante_id: string; ronda_id: string; debe_seleccionar: boolean }
  | { resultado: "ronda_llena" };

/** Valida (campos no vacíos, recortados, longitud razonable). Devuelve los campos inválidos. */
export function validarInscripcion(cuerpo: unknown): { ok: true; datos: DatosInscripcion } | { ok: false; campos: string[] } {
  void cuerpo;
  throw new Error("not implemented: validarInscripcion (#2)");
}

/** Llama a la función SQL `registrar`. */
export async function registrar(db: Db, token: string, datos: DatosInscripcion): Promise<ResultadoRegistro> {
  void db; void token; void datos;
  throw new Error("not implemented: registrar (#2)");
}
