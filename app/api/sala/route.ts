import { obtenerDb } from "@/lib/db";
import { json } from "@/lib/http";

export const dynamic = "force-dynamic";

export type ResumenSala = {
  estado: string;
  cupo: number;
  inscritos: number;
  aceptaciones: number;
  rondas: number;
  presentaciones: number;
  personas: number;
  tarjetas: { oferta: string; necesidad: string }[];
};

/** GET /api/sala -> conteos públicos de la ronda actual. Sin datos personales. */
export async function GET() {
  return json(await obtenerDb().rpc<ResumenSala>("resumen_sala"));
}
