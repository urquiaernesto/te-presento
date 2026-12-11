-- 0035 · Permisos consolidados (integración). Regla en docs/CONTRATO.md §10.
--
-- Solo el servidor usa la base, como service_role. Las funciones no son security definer: corren con
-- los privilegios de service_role, y en el proyecto real las concesiones automáticas están apagadas.
--
-- Por qué hace falta: Postgres concede EXECUTE a PUBLIC al crear cada función, y el
-- `alter default privileges in schema public revoke execute on functions from public` de 0001 no lo
-- quita (los defaults por esquema solo agregan). 0010 y 0030 lo corrigieron para sus funciones; esta
-- migración fija el estado final de TODAS. Es idempotente y deja el mismo resultado se apliquen o no
-- las concesiones de 0010/0030 (las de tabla más amplias de 0010 se reemplazan por las mínimas).
--
-- Toda función nueva en public debe revocar PUBLIC/anon/authenticated y conceder EXECUTE a
-- service_role en su propia migración; test/permisos.test.ts recorre pg_proc y lo exige.

do $$
declare
  v_funciones constant text[] := array[
    'ronda_actual_id()',
    'nueva_ronda()',
    'leer_estado(text)',
    'registrar(text, text, text, text, text)',
    'datos_seleccion(uuid)',
    'guardar_seleccion(uuid, jsonb)',
    'reservar_reintento(uuid)',
    'responder(text, text)'
  ];
  v_tablas constant text := 'public.rondas, public.participantes, public.propuestas, public.decisiones';
  v_publicos text := 'public';
  v_fn text;
begin
  if exists (select 1 from pg_roles where rolname = 'anon')
     and exists (select 1 from pg_roles where rolname = 'authenticated') then
    v_publicos := 'public, anon, authenticated';
  end if;

  -- Nada para PUBLIC, anon ni authenticated.
  foreach v_fn in array v_funciones loop
    execute format('revoke all on function public.%s from %s', v_fn, v_publicos);
  end loop;
  execute format('revoke all on table %s from %s', v_tablas, v_publicos);

  if not exists (select 1 from pg_roles where rolname = 'service_role') then
    return;  -- PGlite de pruebas sin roles de Supabase: corre como superusuario.
  end if;

  -- service_role: EXECUTE en cada RPC.
  foreach v_fn in array v_funciones loop
    execute format('grant execute on function public.%s to service_role', v_fn);
  end loop;

  -- service_role: solo los privilegios de tabla que usan esas funciones. Se parte de cero para que
  -- el resultado no dependa de lo que concedieron 0010/0030 (revocar en la tabla quita también los
  -- privilegios por columna).
  execute format('revoke all on table %s from service_role', v_tablas);
  --   rondas: leer, abrir (nueva_ronda), bloquear y cambiar de estado (registrar, guardar_seleccion,
  --   reservar_reintento, responder). `select … for update` exige UPDATE en alguna columna.
  grant select, insert on table public.rondas to service_role;
  grant update (estado, error_tipo, error_detalle, actualizada_en) on table public.rondas to service_role;
  --   participantes: inscribir y, con el mismo token mientras se espera, actualizar los datos.
  grant select, insert on table public.participantes to service_role;
  grant update (nombre, ubicacion, oferta, necesidad) on table public.participantes to service_role;
  --   propuestas: guardar_seleccion crea una; decisiones: responder registra una por persona.
  grant select, insert on table public.propuestas to service_role;
  grant select, insert on table public.decisiones to service_role;
end $$;
