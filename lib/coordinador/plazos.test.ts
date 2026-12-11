import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import * as inscripcion from "@/app/api/inscripcion/route";
import * as reintentar from "@/app/api/coordinador/reintentar/route";
import { TIMEOUT_MODELO_MS } from "@/lib/matching/openai";

/**
 * Una selección nunca queda colgada: la consulta al modelo se corta bastante antes de que Vercel mate la
 * función (maxDuration), y reservar_reintento solo retoma una ronda 'seleccionando' cuando ninguna función
 * viva puede seguir con ella (umbral de 0040 mayor que maxDuration).
 */
const umbralColgadaSegundos = () => {
  const sql = readFileSync(join(import.meta.dirname, "..", "..", "supabase", "migrations", "0040_reintento_colgado.sql"), "utf8");
  const m = sql.match(/actualizada_en < now\(\) - interval '(\d+) seconds'/);
  if (!m) throw new Error("0040 sin umbral de selección colgada");
  return Number(m[1]);
};

describe.each([
  ["POST /api/inscripcion (selección en after())", inscripcion],
  ["POST /api/coordinador/reintentar", reintentar],
])("%s", (_ruta, modulo) => {
  it("declara un maxDuration con margen sobre el timeout del modelo y menor que el umbral de colgada", () => {
    const maxDuration = (modulo as { maxDuration?: number }).maxDuration;

    expect(maxDuration).toBeTypeOf("number");
    expect(TIMEOUT_MODELO_MS + 15_000).toBeLessThanOrEqual(maxDuration! * 1000);
    expect(maxDuration!).toBeLessThan(umbralColgadaSegundos());
  });
});
