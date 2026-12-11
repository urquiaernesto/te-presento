import type { Db } from "@/lib/db/tipos";
import type { Decision, EstadoRonda } from "@/lib/estado/tipos";

/** Dueño #4. */
export type ResultadoRespuesta = {
  resultado: "registrada" | "sin_cambios" | "no_invitado";
  estado: EstadoRonda;
};

export function esDecision(x: unknown): x is Decision {
  return x === "acepta" || x === "declina";
}

/** Llama a la función SQL `responder`. */
export async function responder(db: Db, token: string, decision: Decision): Promise<ResultadoRespuesta> {
  void db; void token; void decision;
  throw new Error("not implemented: responder (#4)");
}
