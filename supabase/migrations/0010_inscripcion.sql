-- 0010 · Ticket #2 Inscripción (dueño: #2).
--
-- registrar: inscribe o actualiza (mismo token) en la ronda actual, de forma atómica.
-- Devuelve:
--   {"resultado":"inscrito","participante_id":uuid,"ronda_id":uuid,"debe_seleccionar":bool}
--   {"resultado":"ronda_llena"}            -- token nuevo y ya hay `cupo` inscritos
create or replace function registrar(
  p_token text, p_nombre text, p_ubicacion text, p_oferta text, p_necesidad text
) returns jsonb
language plpgsql as $$
declare
  v_ronda rondas;
  v_id uuid;
  v_inscritos int;
begin
  select * into v_ronda from rondas where id = ronda_actual_id() for update;

  -- Reenvío desde la misma sesión: misma fila; los datos solo cambian mientras se espera.
  select id into v_id from participantes where ronda_id = v_ronda.id and token_sesion = p_token;
  if v_id is not null then
    if v_ronda.estado = 'esperando' then
      update participantes
         set nombre = p_nombre, ubicacion = p_ubicacion, oferta = p_oferta, necesidad = p_necesidad
       where id = v_id;
    end if;
    return jsonb_build_object('resultado', 'inscrito', 'participante_id', v_id,
                              'ronda_id', v_ronda.id, 'debe_seleccionar', false);
  end if;

  select count(*) into v_inscritos from participantes where ronda_id = v_ronda.id;
  if v_ronda.estado <> 'esperando' or v_inscritos >= v_ronda.cupo then
    return jsonb_build_object('resultado', 'ronda_llena');
  end if;

  insert into participantes (ronda_id, token_sesion, nombre, ubicacion, oferta, necesidad)
  values (v_ronda.id, p_token, p_nombre, p_ubicacion, p_oferta, p_necesidad)
  returning id into v_id;

  -- Quien completa el cupo (y solo esa llamada, por el bloqueo de la ronda) reserva la selección.
  if v_inscritos + 1 = v_ronda.cupo then
    update rondas set estado = 'seleccionando', actualizada_en = now() where id = v_ronda.id;
    return jsonb_build_object('resultado', 'inscrito', 'participante_id', v_id,
                              'ronda_id', v_ronda.id, 'debe_seleccionar', true);
  end if;

  return jsonb_build_object('resultado', 'inscrito', 'participante_id', v_id,
                            'ronda_id', v_ronda.id, 'debe_seleccionar', false);
end $$;

-- Permisos. El proyecto real no da grants automáticos de la Data API y las funciones no son
-- security definer: corren con los privilegios de quien llama (service_role). Por eso:
-- 1) Postgres da EXECUTE a PUBLIC al crear una función, y la revocación por esquema de 0001 no lo
--    quita; se revoca explícitamente en cada función que usa la inscripción.
-- 2) service_role recibe EXECUTE sobre esas funciones y los privilegios de tabla que necesitan
--    registrar (rondas, participantes) y leer_estado (las cuatro tablas, solo lectura).
revoke execute on function registrar(text, text, text, text, text) from public;
revoke execute on function ronda_actual_id() from public;
revoke execute on function leer_estado(text) from public;
do $$
begin
  if exists (select 1 from pg_roles where rolname = 'anon') then
    execute 'revoke execute on function registrar(text, text, text, text, text) from anon, authenticated';
    execute 'revoke execute on function ronda_actual_id() from anon, authenticated';
    execute 'revoke execute on function leer_estado(text) from anon, authenticated';
  end if;
  if exists (select 1 from pg_roles where rolname = 'service_role') then
    execute 'grant execute on function registrar(text, text, text, text, text) to service_role';
    execute 'grant execute on function ronda_actual_id() to service_role';
    execute 'grant execute on function leer_estado(text) to service_role';
    execute 'grant select, update on rondas to service_role';
    execute 'grant select, insert, update on participantes to service_role';
    execute 'grant select on propuestas, decisiones to service_role';
  end if;
end $$;
