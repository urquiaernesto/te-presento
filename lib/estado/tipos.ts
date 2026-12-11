/** Estados de la ronda (columna rondas.estado). */
export type EstadoRonda =
  | "esperando"
  | "seleccionando"
  | "propuesta"
  | "sin_coincidencia"
  | "error_seleccion"
  | "presentada"
  | "cerrada";

export type Decision = "acepta" | "declina";

/** Lo que devuelve la función SQL leer_estado(p_token). Nunca sale del servidor tal cual. */
export interface EstadoCrudo {
  ronda: { id: string; estado: EstadoRonda; cupo: number; inscritos: number } | null;
  participante: { id: string } | null;
  propuesta: {
    participante_a: string;
    participante_b: string;
    motivo: string;
    /** participante_id -> decisión */
    decisiones: Record<string, Decision>;
  } | null;
  /** Solo presente si la ronda está 'presentada' y la sesión es parte de la pareja. */
  contraparte: { nombre: string; ubicacion: string } | null;
}

/**
 * Vista que recibe el teléfono (respuesta JSON de GET /api/estado, POST /api/inscripcion
 * y POST /api/respuesta). Etiquetada por `vista`.
 * PRIVACIDAD: `contraparte` existe SOLO en la vista "presentada".
 */
export type VistaParticipante =
  // dueño #2
  | { vista: "sin_inscripcion" }
  | { vista: "esperando"; fase: "inscripciones" | "seleccionando"; inscritos: number; cupo: number }
  | { vista: "cerrada_sin_coincidencia" }
  // dueño #4
  | { vista: "cerrada_sin_invitacion" }
  | { vista: "invitada"; motivo: string }
  | { vista: "aceptaste_esperando"; motivo: string }
  | { vista: "presentada"; motivo: string; contraparte: { nombre: string; ubicacion: string } }
  | { vista: "cerrada_rechazo" };

export type NombreVista = VistaParticipante["vista"];

/** Vistas en las que el teléfono consulta cada 3 s. */
export const VISTAS_CON_CONSULTA: readonly NombreVista[] = ["esperando", "invitada", "aceptaste_esperando"];
