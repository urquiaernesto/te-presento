import "server-only";
import { randomBytes } from "node:crypto";
import { cookies } from "next/headers";

export const COOKIE_SESION = "tp_sesion";

/** Token de la sesión privada, o null si el teléfono aún no tiene cookie. */
export async function leerToken(): Promise<string | null> {
  return (await cookies()).get(COOKIE_SESION)?.value ?? null;
}

/** Devuelve el token existente o crea uno y fija la cookie (solo en Route Handlers / Server Actions). */
export async function obtenerOCrearToken(): Promise<string> {
  const existente = await leerToken();
  if (existente) return existente;
  const token = randomBytes(32).toString("base64url");
  (await cookies()).set(COOKIE_SESION, token, {
    httpOnly: true,
    secure: true,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 12,
  });
  return token;
}
