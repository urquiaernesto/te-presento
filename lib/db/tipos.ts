/** Acceso a Postgres solo mediante funciones (RPC) con argumentos con nombre. */
export interface Db {
  rpc<T = unknown>(nombre: string, args?: Record<string, unknown>): Promise<T>;
}
