-- 0001 · Andamiaje (dueño: base). Esquema completo y lecturas compartidas.
-- Los tickets NO editan este archivo: agregan funciones en sus propias migraciones.

-- Nada es ejecutable por roles públicos. Solo service_role (servidor) usa la base.
alter default privileges in schema public revoke execute on functions from public;

create table rondas (
  id uuid primary key default gen_random_uuid(),
  estado text not null default 'esperando'
    check (estado in ('esperando','seleccionando','propuesta','sin_coincidencia','error_seleccion','presentada','cerrada')),
  cupo int not null default 5,
  error_tipo text check (error_tipo in ('provider','invalid')),
  error_detalle text,
  creada_en timestamptz not null default now(),
  actualizada_en timestamptz not null default now()
);

create table participantes (
  id uuid primary key default gen_random_uuid(),
  ronda_id uuid not null references rondas(id),
  token_sesion text not null,
  nombre text not null,
  ubicacion text not null,
  oferta text not null,
  necesidad text not null,
  creado_en timestamptz not null default now(),
  unique (ronda_id, token_sesion)
);

create table propuestas (
  ronda_id uuid primary key references rondas(id),
  participante_a uuid not null references participantes(id),
  participante_b uuid not null references participantes(id),
  motivo text not null check (length(trim(motivo)) > 0),
  creada_en timestamptz not null default now(),
  check (participante_a <> participante_b)
);

create table decisiones (
  ronda_id uuid not null references propuestas(ronda_id),
  participante_id uuid not null references participantes(id),
  decision text not null check (decision in ('acepta','declina')),
  creada_en timestamptz not null default now(),
  primary key (ronda_id, participante_id)
);

alter table rondas enable row level security;
alter table participantes enable row level security;
alter table propuestas enable row level security;
alter table decisiones enable row level security;

do $$
begin
  if exists (select 1 from pg_roles where rolname = 'anon') then
    execute 'revoke all on all tables in schema public from anon, authenticated';
    execute 'alter default privileges in schema public revoke all on tables from anon, authenticated';
    execute 'alter default privileges in schema public revoke execute on functions from anon, authenticated';
  end if;
end $$;

-- Ronda actual = la más reciente.
create function ronda_actual_id() returns uuid
language sql stable as $$
  select id from rondas order by creada_en desc, id desc limit 1
$$;

-- Abre una ronda limpia y devuelve su id (para ensayos).
create function nueva_ronda() returns uuid
language sql as $$
  insert into rondas default values returning id
$$;

-- Lectura cruda del estado de una sesión en la ronda actual. La proyección a vistas
-- se hace en TypeScript (lib/estado). `contraparte` SOLO se llena si la ronda está 'presentada'.
create function leer_estado(p_token text) returns jsonb
language plpgsql stable as $$
declare
  v_ronda rondas;
  v_part participantes;
  v_prop propuestas;
  v_otro uuid;
  v_contraparte jsonb := null;
begin
  select * into v_ronda from rondas where id = ronda_actual_id();
  if v_ronda.id is null then
    return jsonb_build_object('ronda', null, 'participante', null, 'propuesta', null, 'contraparte', null);
  end if;

  select * into v_part from participantes where ronda_id = v_ronda.id and token_sesion = p_token;
  select * into v_prop from propuestas where ronda_id = v_ronda.id;

  if v_part.id is not null and v_prop.ronda_id is not null
     and v_part.id in (v_prop.participante_a, v_prop.participante_b)
     and v_ronda.estado = 'presentada' then
    v_otro := case when v_part.id = v_prop.participante_a then v_prop.participante_b else v_prop.participante_a end;
    select jsonb_build_object('nombre', nombre, 'ubicacion', ubicacion) into v_contraparte
      from participantes where id = v_otro;
  end if;

  return jsonb_build_object(
    'ronda', jsonb_build_object(
      'id', v_ronda.id,
      'estado', v_ronda.estado,
      'cupo', v_ronda.cupo,
      'inscritos', (select count(*) from participantes where ronda_id = v_ronda.id)
    ),
    'participante', case when v_part.id is null then null else jsonb_build_object('id', v_part.id) end,
    'propuesta', case when v_prop.ronda_id is null then null else jsonb_build_object(
      'participante_a', v_prop.participante_a,
      'participante_b', v_prop.participante_b,
      'motivo', v_prop.motivo,
      'decisiones', coalesce((select jsonb_object_agg(participante_id, decision) from decisiones where ronda_id = v_ronda.id), '{}'::jsonb)
    ) end,
    'contraparte', v_contraparte
  );
end $$;

-- Ronda inicial.
insert into rondas default values;
