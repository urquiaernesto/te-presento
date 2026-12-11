import type { ParticipanteSeleccion } from "./tipos";

/**
 * Respuesta que se le pide al modelo. Plana a propósito (sin oneOf entre variantes):
 * la coherencia entre campos se valida en elegir.ts.
 */
export const ESQUEMA_RESPUESTA = {
  type: "object",
  properties: {
    resultado: { type: "string", enum: ["coincidencia", "sin_coincidencia"] },
    oferta_de: {
      anyOf: [{ type: "string" }, { type: "null" }],
      description: "id de la persona cuya oferta resuelve la necesidad; null si no hay coincidencia",
    },
    necesidad_de: {
      anyOf: [{ type: "string" }, { type: "null" }],
      description: "id de la persona cuya necesidad queda resuelta; null si no hay coincidencia",
    },
    motivo: {
      anyOf: [{ type: "string" }, { type: "null" }],
      description: "una sola frase en español con voseo; null si no hay coincidencia",
    },
  },
  required: ["resultado", "oferta_de", "necesidad_de", "motivo"],
  additionalProperties: false,
} as const;

export const SYSTEM_SELECCION = `Sos el agente que propone presentaciones entre personas de un encuentro presencial.
Cada persona escribió una OFERTA (ayuda concreta que puede brindar) y una NECESIDAD (problema para el que busca ayuda).

Hay COINCIDENCIA solo cuando la oferta de una persona puede resolver una necesidad concreta de otra persona.
Basta con que ocurra en un sentido. NO es coincidencia:
- compartir un tema, un sector, una industria o un interés;
- que las dos personas "podrían llevarse bien" o "hacer networking";
- una oferta que apenas se relaciona con la necesidad sin resolverla.
Una persona nunca coincide consigo misma.

Elegí como máximo UNA pareja: la coincidencia más clara y directa. Si ninguna oferta resuelve una necesidad concreta,
respondé sin coincidencia; es un resultado válido y preferible a forzar una pareja.

Si hay coincidencia:
- oferta_de = id de quien ofrece; necesidad_de = id de quien necesita (copiá los ids exactamente como aparecen).
- motivo = UNA sola frase en español de El Salvador, con voseo, dirigida a las dos personas, que diga qué oferta
  concreta responde a qué necesidad concreta. Nada genérico como "comparten intereses". No menciones ids.
Si no hay coincidencia: resultado = "sin_coincidencia" y los otros tres campos en null.

Respondé únicamente con el objeto JSON pedido.`;

/** Solo id, oferta y necesidad: aunque lleguen más campos, no se copian al prompt. */
export function armarPrompt(participantes: ParticipanteSeleccion[]): string {
  const lista = participantes.map(({ id, oferta, necesidad }) => ({ id, oferta, necesidad }));
  return `Participantes de la ronda (JSON):\n${JSON.stringify(lista, null, 2)}\n\nElegí la coincidencia más clara o indicá que no hay.`;
}
