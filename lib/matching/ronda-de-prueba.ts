import type { PGlite } from "@electric-sql/pglite";

/** Cinco inscritos de ensayo, con nombre y ubicación que nunca deben llegar al modelo. */
export const PERSONAS = [
  { nombre: "Ana", ubicacion: "Mesa 3", oferta: "Automatizo cobros para pymes", necesidad: "Un diseñador web" },
  { nombre: "Beto", ubicacion: "Barra", oferta: "Clases de guitarra", necesidad: "Pierdo los viernes persiguiendo facturas" },
  { nombre: "Caro", ubicacion: "Patio", oferta: "Fotografía de producto", necesidad: "Mentoría en ventas" },
  { nombre: "Dani", ubicacion: "Entrada", oferta: "Traducción al inglés", necesidad: "Un local para eventos" },
  { nombre: "Eli", ubicacion: "Escenario", oferta: "Reparo bicicletas", necesidad: "Aprender Excel" },
];

/** Ronda actual con los cinco inscritos (tokens token-0..4), puesta en `estado`. Solo para pruebas. */
export async function prepararRonda(pg: PGlite, estado = "seleccionando") {
  const ronda = (await pg.query<{ id: string }>("select ronda_actual_id() as id")).rows[0].id;
  const ids: string[] = [];
  for (const [i, p] of PERSONAS.entries()) {
    const r = await pg.query<{ id: string }>(
      `insert into participantes (ronda_id, token_sesion, nombre, ubicacion, oferta, necesidad)
       values ($1, $2, $3, $4, $5, $6) returning id`,
      [ronda, `token-${i}`, p.nombre, p.ubicacion, p.oferta, p.necesidad],
    );
    ids.push(r.rows[0].id);
  }
  await pg.query("update rondas set estado = $2 where id = $1", [ronda, estado]);
  return { ronda, ids };
}
