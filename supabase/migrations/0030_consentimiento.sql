-- 0030 · Ticket #4 Consentimiento (dueño: #4).
--
-- responder: registra la decisión del participante (por token) en la ronda actual, atómicamente
-- (bloquea la fila de la ronda, así una aceptación y un rechazo simultáneos se serializan). Reglas:
--   - Solo si la ronda está 'propuesta' y el participante es a o b; si no, no cambia nada.
--   - Una decisión por persona: la primera gana (on conflict do nothing). Repetir = sin cambios.
--   - 'declina' -> ronda 'cerrada' (final). Dos 'acepta' -> ronda 'presentada' (final).
-- p_decision in ('acepta','declina').
-- Devuelve {"resultado": "registrada" | "sin_cambios" | "no_invitado", "estado": text}
create or replace function responder(p_token text, p_decision text) returns jsonb
language plpgsql as $$
declare
  v_ronda rondas;
  v_part_id uuid;
  v_prop propuestas;
  v_insertadas int;
begin
  if p_decision is null or p_decision not in ('acepta', 'declina') then
    raise exception 'decision invalida: %', p_decision using errcode = '22023';
  end if;

  select * into v_ronda from rondas where id = ronda_actual_id() for update;
  if v_ronda.id is null then
    return jsonb_build_object('resultado', 'no_invitado', 'estado', null);
  end if;

  select id into v_part_id from participantes where ronda_id = v_ronda.id and token_sesion = p_token;
  select * into v_prop from propuestas where ronda_id = v_ronda.id;

  if v_part_id is null or v_prop.ronda_id is null
     or v_part_id not in (v_prop.participante_a, v_prop.participante_b) then
    return jsonb_build_object('resultado', 'no_invitado', 'estado', v_ronda.estado);
  end if;

  if v_ronda.estado <> 'propuesta' then
    return jsonb_build_object('resultado', 'sin_cambios', 'estado', v_ronda.estado);
  end if;

  insert into decisiones (ronda_id, participante_id, decision)
    values (v_ronda.id, v_part_id, p_decision)
    on conflict (ronda_id, participante_id) do nothing;
  get diagnostics v_insertadas = row_count;
  if v_insertadas = 0 then
    return jsonb_build_object('resultado', 'sin_cambios', 'estado', v_ronda.estado);
  end if;

  if p_decision = 'declina' then
    v_ronda.estado := 'cerrada';
  elsif (select count(*) from decisiones where ronda_id = v_ronda.id and decision = 'acepta') = 2 then
    v_ronda.estado := 'presentada';
  end if;

  update rondas set estado = v_ronda.estado, actualizada_en = now()
    where id = v_ronda.id and estado is distinct from v_ronda.estado;

  return jsonb_build_object('resultado', 'registrada', 'estado', v_ronda.estado);
end $$;

-- Privilegios. En Supabase las concesiones automáticas de la Data API están apagadas y las funciones
-- no son `security definer`: corren con los privilegios de service_role, que necesita EXECUTE en las
-- funciones y los privilegios de tabla que estas usan. Nada para PUBLIC, anon ni authenticated.
-- (El `alter default privileges in schema public revoke execute ... from public` de 0001 no quita el
-- EXECUTE global que Postgres concede a PUBLIC; por eso se revoca aquí función por función.)
-- POST /api/respuesta llama responder y leer_estado; ambas usan ronda_actual_id.
revoke all on function responder(text, text), leer_estado(text), ronda_actual_id() from public;

do $$
begin
  if exists (select 1 from pg_roles where rolname = 'anon') then
    execute 'revoke all on function responder(text, text), leer_estado(text), ronda_actual_id() from anon, authenticated';
  end if;
  if exists (select 1 from pg_roles where rolname = 'service_role') then
    execute 'grant execute on function responder(text, text), leer_estado(text), ronda_actual_id() to service_role';
    execute 'grant select on table rondas, participantes, propuestas, decisiones to service_role';
    execute 'grant insert on table decisiones to service_role';
    execute 'grant update (estado, actualizada_en) on table rondas to service_role';
  end if;
end $$;
