-- Resumen público de la sala para la pantalla grande: solo conteos y estados, nunca nombres,
-- ubicaciones, ofertas ni motivos.
create or replace function resumen_sala() returns jsonb
language sql stable as $$
  with r as (select * from rondas where id = ronda_actual_id())
  select jsonb_build_object(
    'estado', coalesce((select estado from r), 'sin_ronda'),
    'cupo', coalesce((select cupo from r), 5),
    'inscritos', (select count(*) from participantes p, r where p.ronda_id = r.id),
    'aceptaciones', (select count(*) from decisiones d, r where d.ronda_id = r.id and d.decision = 'acepta'),
    'rondas', (select count(*) from rondas),
    'presentaciones', (select count(*) from rondas where estado = 'presentada'),
    'personas', (select count(*) from participantes)
  )
$$;

do $$
begin
  revoke all on function public.resumen_sala() from public;
  if exists (select 1 from pg_roles where rolname = 'anon')
     and exists (select 1 from pg_roles where rolname = 'authenticated') then
    revoke all on function public.resumen_sala() from anon, authenticated;
  end if;
  if exists (select 1 from pg_roles where rolname = 'service_role') then
    grant execute on function public.resumen_sala() to service_role;
  end if;
end $$;
