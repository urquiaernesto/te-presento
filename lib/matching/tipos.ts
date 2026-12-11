/** Dueño #3. Entrada del matcher: SIN nombre ni ubicación. */
export interface ParticipanteSeleccion {
  id: string;
  oferta: string;
  necesidad: string;
}

/**
 * Resultado etiquetado del matcher.
 * - match: a ofrece algo que resuelve una necesidad concreta de b (basta un sentido);
 *   a !== b, ambos ids de la entrada; reason = una frase en español (voseo) que vincula oferta y necesidad.
 * - no_match: ninguna oferta resuelve una necesidad concreta.
 * - error: provider = fallo/timeout del proveedor; invalid = respuesta no parseable o ids inválidos.
 */
export type ResultadoCoincidencia =
  | { type: "match"; a: string; b: string; reason: string }
  | { type: "no_match" }
  | { type: "error"; kind: "provider" | "invalid"; message: string };

/** Cliente de modelo inyectable: texto en, texto out. Lanza en fallo del proveedor. */
export interface ClienteModelo {
  completar(entrada: { system: string; prompt: string }): Promise<string>;
}
