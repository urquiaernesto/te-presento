-- 0040 · Integración (#5): una selección nunca queda colgada en 'seleccionando' (SPEC, historia 15).
--
-- Si la función que corría la selección muere a mitad (timeout de Vercel, despliegue, caída), la ronda queda en
-- 'seleccionando' y nadie la saca de ahí. reservar_reintento ahora acepta también una ronda que lleva más de
-- 90 segundos en 'seleccionando'. Ninguna selección viva dura tanto: la consulta al modelo se corta a los 35 s
-- (TIMEOUT_MODELO_MS) y las rutas que seleccionan tienen maxDuration = 60 s (export de app/api/inscripcion y app/api/coordinador/reintentar).
--
-- Atomicidad: el update condicional toma el bloqueo de la fila y vuelve a evaluar el where tras esperar; como
-- renueva actualizada_en, de dos llamadas simultáneas solo una cumple la condición y obtiene true. Además
-- guardar_seleccion solo aplica en 'seleccionando' y propuestas.ronda_id es PK: se publica una sola propuesta.
--
-- Misma firma que en 0020 (create or replace conserva los privilegios), pero se vuelven a cerrar aquí como pide
-- docs/CONTRATO.md §10.
create or replace function reservar_reintento(p_ronda_id uuid) returns boolean
language plpgsql as $$
declare
  v_filas int;
begin
  update rondas set estado = 'seleccionando', actualizada_en = now()
    where id = p_ronda_id
      and (estado = 'error_seleccion'
           or (estado = 'seleccionando' and actualizada_en < now() - interval '90 seconds'));
  get diagnostics v_filas = row_count;
  return v_filas = 1;
end $$;

do $$
begin
  revoke all on function public.reservar_reintento(uuid) from public;
  if exists (select 1 from pg_roles where rolname = 'anon')
     and exists (select 1 from pg_roles where rolname = 'authenticated') then
    revoke all on function public.reservar_reintento(uuid) from anon, authenticated;
  end if;
  if exists (select 1 from pg_roles where rolname = 'service_role') then
    grant execute on function public.reservar_reintento(uuid) to service_role;
  end if;
end $$;
