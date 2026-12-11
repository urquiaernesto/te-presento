-- 0010 · Ticket #2 Inscripción (dueño: #2). STUB: reemplazar el cuerpo, conservar la firma.
--
-- registrar: inscribe o actualiza (mismo token) en la ronda actual, de forma atómica.
-- Bloquear la fila de la ronda (select ... for update) para serializar inscripciones.
-- Devuelve:
--   {"resultado":"inscrito","participante_id":uuid,"ronda_id":uuid,"debe_seleccionar":bool}
--   {"resultado":"ronda_llena"}            -- token nuevo y ya hay `cupo` inscritos
-- debe_seleccionar = true SOLO en la llamada que pasó la ronda de 'esperando' a 'seleccionando'.
-- Un reenvío con el mismo token actualiza los 4 campos solo mientras la ronda esté 'esperando';
-- después devuelve "inscrito" sin cambios y debe_seleccionar=false.
create or replace function registrar(
  p_token text, p_nombre text, p_ubicacion text, p_oferta text, p_necesidad text
) returns jsonb
language plpgsql as $$
begin
  raise exception 'not implemented: registrar (#2)';
end $$;
