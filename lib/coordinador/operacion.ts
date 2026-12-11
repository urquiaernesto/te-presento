import "server-only";
import { createHash, timingSafeEqual } from "node:crypto";
import type { Db } from "@/lib/db/tipos";
import type { EstadoRonda } from "@/lib/estado/tipos";
import { ejecutarSeleccion } from "@/lib/matching/ejecutar";
import type { ClienteModelo } from "@/lib/matching/tipos";

/**
 * Dueño #5. Lógica de las rutas del coordinador sin Next (las rutas solo leen header, entorno y cuerpo).
 * Ambas exigen `Authorization: Bearer $COORDINATOR_TOKEN`; sin token configurado, nadie entra.
 */

export interface RespuestaHttp {
  status: number;
  cuerpo: unknown;
}

interface Pedido {
  /** Valor del header Authorization, o null. */
  authorization: string | null;
  /** COORDINATOR_TOKEN del servidor. */
  token: string | undefined;
}

const NO_AUTORIZADO: RespuestaHttp = { status: 401, cuerpo: { error: "no_autorizado" } };
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Comparación en tiempo constante: se comparan los hashes, así ni el largo del token se filtra. */
function autorizado({ authorization, token }: Pedido): boolean {
  if (!token || !authorization?.startsWith("Bearer ")) return false;
  const hash = (s: string) => createHash("sha256").update(s).digest();
  return timingSafeEqual(hash(authorization.slice("Bearer ".length)), hash(token));
}

/** POST /api/coordinador/nueva-ronda → 200 { ronda_id } · 401. */
export async function atenderNuevaRonda(db: Db, pedido: Pedido): Promise<RespuestaHttp> {
  if (!autorizado(pedido)) return NO_AUTORIZADO;
  return { status: 200, cuerpo: { ronda_id: await db.rpc<string>("nueva_ronda") } };
}

/**
 * POST /api/coordinador/reintentar → 200 { reservada, estado } · 400 · 401 · 404.
 * Ejecuta como máximo una selección: solo si reservar_reintento la reservó (ronda en error, o colgada en
 * 'seleccionando' más allá del umbral de 0040). Si no, informa el estado actual sin consultar al modelo.
 */
export async function atenderReintento(
  db: Db,
  pedido: Pedido & { cuerpo: unknown; modelo?: ClienteModelo },
): Promise<RespuestaHttp> {
  if (!autorizado(pedido)) return NO_AUTORIZADO;

  const pedida = pedido.cuerpo !== null && typeof pedido.cuerpo === "object"
    ? (pedido.cuerpo as { ronda_id?: unknown }).ronda_id
    : undefined;
  if (pedida !== undefined && (typeof pedida !== "string" || !UUID.test(pedida))) {
    return { status: 400, cuerpo: { error: "ronda_invalida" } };
  }
  const rondaId = pedida ?? (await db.rpc<string>("ronda_actual_id"));

  if (await db.rpc<boolean>("reservar_reintento", { p_ronda_id: rondaId })) {
    const { estado } = await ejecutarSeleccion(db, rondaId, pedido.modelo);
    return { status: 200, cuerpo: { reservada: true, estado } };
  }
  const datos = await db.rpc<{ estado: EstadoRonda } | null>("datos_seleccion", { p_ronda_id: rondaId });
  if (!datos) return { status: 404, cuerpo: { error: "ronda_inexistente" } };
  return { status: 200, cuerpo: { reservada: false, estado: datos.estado } };
}
