import type { Db } from "@/lib/db/tipos";
import type { EstadoRonda } from "@/lib/estado/tipos";
import type { ClienteModelo } from "./tipos";

/**
 * Dueño #3. Orquesta una selección YA RESERVADA (ronda en 'seleccionando'):
 * datos_seleccion -> elegirCoincidencia -> guardar_seleccion. Devuelve el estado final.
 * La llama POST /api/inscripcion (vía after()) cuando debe_seleccionar=true, y el reintento del coordinador.
 * `modelo` por defecto: crearClienteAnthropic().
 */
export async function ejecutarSeleccion(
  db: Db,
  rondaId: string,
  modelo?: ClienteModelo,
): Promise<{ aplicado: boolean; estado: EstadoRonda }> {
  void db; void rondaId; void modelo;
  throw new Error("not implemented: ejecutarSeleccion (#3)");
}
