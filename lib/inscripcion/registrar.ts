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

/** Longitud máxima de cada campo, ya recortado. */
const MAXIMOS: Record<keyof DatosInscripcion, number> = {
  nombre: 80,
  ubicacion: 160,
  oferta: 2000,
  necesidad: 2000,
};

/** Valida (campos no vacíos, recortados, longitud razonable). Devuelve los campos inválidos. */
export function validarInscripcion(cuerpo: unknown): { ok: true; datos: DatosInscripcion } | { ok: false; campos: string[] } {
  const entrada = (typeof cuerpo === "object" && cuerpo !== null ? cuerpo : {}) as Record<string, unknown>;
  const datos = {} as DatosInscripcion;
  const campos: string[] = [];
  for (const campo of Object.keys(MAXIMOS) as (keyof DatosInscripcion)[]) {
    const valor = entrada[campo];
    const texto = typeof valor === "string" ? valor.trim() : "";
    if (texto.length === 0 || texto.length > MAXIMOS[campo]) campos.push(campo);
    datos[campo] = texto;
  }
  return campos.length > 0 ? { ok: false, campos } : { ok: true, datos };
}

/** Llama a la función SQL `registrar`. */
export async function registrar(db: Db, token: string, datos: DatosInscripcion): Promise<ResultadoRegistro> {
  return db.rpc<ResultadoRegistro>("registrar", {
    p_token: token,
    p_nombre: datos.nombre,
    p_ubicacion: datos.ubicacion,
    p_oferta: datos.oferta,
    p_necesidad: datos.necesidad,
  });
}
