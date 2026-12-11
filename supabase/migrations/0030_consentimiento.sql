-- 0030 · Ticket #4 Consentimiento (dueño: #4). STUB: reemplazar el cuerpo, conservar la firma.
--
-- responder: registra la decisión del participante (por token) en la ronda actual, atómicamente
-- (bloquear la fila de la ronda). Reglas:
--   - Solo si la ronda está 'propuesta' y el participante es a o b; si no, no cambia nada.
--   - Una decisión por persona: la primera gana (on conflict do nothing). Repetir = sin cambios.
--   - 'declina' -> ronda 'cerrada'. Dos 'acepta' -> ronda 'presentada'.
-- p_decision in ('acepta','declina').
-- Devuelve {"resultado": "registrada" | "sin_cambios" | "no_invitado", "estado": text}
create or replace function responder(p_token text, p_decision text) returns jsonb
language plpgsql as $$
begin
  raise exception 'not implemented: responder (#4)';
end $$;
