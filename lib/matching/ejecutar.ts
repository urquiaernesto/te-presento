import type { Db } from "@/lib/db/tipos";
import type { EstadoRonda } from "@/lib/estado/tipos";
import { crearClienteAnthropic } from "./anthropic";
import { elegirCoincidencia } from "./elegir";
import type { ClienteModelo, ParticipanteSeleccion } from "./tipos";

/**
 * Dueño #3. Orquesta una selección YA RESERVADA (ronda en 'seleccionando'):
 * datos_seleccion -> elegirCoincidencia -> guardar_seleccion. Devuelve el estado final.
 * La llama POST /api/inscripcion (vía after()) cuando debe_seleccionar=true, y el reintento del coordinador.
 * `modelo` por defecto: crearClienteAnthropic(). Si la ronda ya no está 'seleccionando', no consulta al modelo.
 * Solo lanza si falla la base.
 */
export async function ejecutarSeleccion(
  db: Db,
  rondaId: string,
  modelo: ClienteModelo = crearClienteAnthropic(),
): Promise<{ aplicado: boolean; estado: EstadoRonda }> {
  const datos = await db.rpc<{ estado: EstadoRonda; participantes: ParticipanteSeleccion[] } | null>(
    "datos_seleccion",
    { p_ronda_id: rondaId },
  );
  if (!datos) throw new Error(`ronda inexistente: ${rondaId}`);
  if (datos.estado !== "seleccionando") return { aplicado: false, estado: datos.estado };

  const resultado = await elegirCoincidencia(datos.participantes, modelo);
  return db.rpc("guardar_seleccion", { p_ronda_id: rondaId, p_resultado: resultado });
}
