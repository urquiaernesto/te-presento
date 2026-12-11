/** Respuesta JSON sin caché (las vistas son privadas por sesión). */
export function json(cuerpo: unknown, status = 200): Response {
  return Response.json(cuerpo, { status, headers: { "Cache-Control": "no-store" } });
}
