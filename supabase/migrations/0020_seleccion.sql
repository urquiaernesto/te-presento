-- 0020 · Ticket #3 Coincidencias (dueño: #3).
--
-- datos_seleccion: lo único que ve el modelo. NUNCA nombre ni ubicación.
--   {"estado": text, "participantes": [{"id": uuid, "oferta": text, "necesidad": text}, ...]}
create or replace function datos_seleccion(p_ronda_id uuid) returns jsonb
language sql stable as $$
  select jsonb_build_object(
    'estado', r.estado,
    'participantes', coalesce((
      select jsonb_agg(jsonb_build_object('id', p.id, 'oferta', p.oferta, 'necesidad', p.necesidad)
                       order by p.creado_en, p.id)
        from participantes p
       where p.ronda_id = r.id
    ), '[]'::jsonb)
  )
  from rondas r
  where r.id = p_ronda_id
$$;

-- guardar_seleccion: aplica el resultado del matcher SOLO si la ronda está 'seleccionando'
-- (bloquea la fila de la ronda). p_resultado es el ResultadoCoincidencia serializado:
--   {"type":"match","a":uuid,"b":uuid,"reason":text} -> inserta propuesta, estado 'propuesta'
--     (a y b deben ser distintos y de esa ronda; si no, se trata como error 'invalid')
--   {"type":"no_match"}                                -> estado 'sin_coincidencia'
--   {"type":"error","kind":"provider"|"invalid","message":text}
--                                                      -> estado 'error_seleccion' + error_tipo/detalle
-- Devuelve {"aplicado": bool, "estado": text}. Si la ronda no está 'seleccionando', aplicado=false.
create or replace function guardar_seleccion(p_ronda_id uuid, p_resultado jsonb) returns jsonb
language plpgsql as $$
declare
  v_estado text;
  v_tipo text := p_resultado->>'type';
  v_a text := p_resultado->>'a';
  v_b text := p_resultado->>'b';
  v_motivo text := btrim(coalesce(p_resultado->>'reason', ''));
  v_uuid constant text := '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$';
  v_error_tipo text;
  v_error_detalle text;
begin
  select estado into v_estado from rondas where id = p_ronda_id for update;
  if v_estado is distinct from 'seleccionando' then
    return jsonb_build_object('aplicado', false, 'estado', v_estado);
  end if;

  if v_tipo = 'match' then
    if v_a is null or v_b is null or v_a !~ v_uuid or v_b !~ v_uuid then
      v_error_detalle := 'match con ids que no son uuid';
    elsif v_a::uuid = v_b::uuid then
      v_error_detalle := 'match con ids iguales';
    elsif (select count(*) from participantes
            where ronda_id = p_ronda_id and id in (v_a::uuid, v_b::uuid)) <> 2 then
      v_error_detalle := 'match con ids que no son de la ronda';
    elsif v_motivo = '' then
      v_error_detalle := 'match sin motivo';
    else
      insert into propuestas (ronda_id, participante_a, participante_b, motivo)
        values (p_ronda_id, v_a::uuid, v_b::uuid, v_motivo);
      update rondas set estado = 'propuesta', error_tipo = null, error_detalle = null, actualizada_en = now()
        where id = p_ronda_id;
      return jsonb_build_object('aplicado', true, 'estado', 'propuesta');
    end if;
    v_error_tipo := 'invalid';
  elsif v_tipo = 'no_match' then
    update rondas set estado = 'sin_coincidencia', error_tipo = null, error_detalle = null, actualizada_en = now()
      where id = p_ronda_id;
    return jsonb_build_object('aplicado', true, 'estado', 'sin_coincidencia');
  elsif v_tipo = 'error' and p_resultado->>'kind' in ('provider', 'invalid') then
    v_error_tipo := p_resultado->>'kind';
    v_error_detalle := coalesce(p_resultado->>'message', '');
  else
    v_error_tipo := 'invalid';
    v_error_detalle := 'resultado desconocido: ' || coalesce(v_tipo, 'null');
  end if;

  update rondas set estado = 'error_seleccion', error_tipo = v_error_tipo,
                    error_detalle = left(v_error_detalle, 1000), actualizada_en = now()
    where id = p_ronda_id;
  return jsonb_build_object('aplicado', true, 'estado', 'error_seleccion');
end $$;

-- reservar_reintento: 'error_seleccion' -> 'seleccionando' (atómico). true solo para quien reservó.
-- El update condicional toma el bloqueo de la fila: de dos llamadas simultáneas, solo una ve 'error_seleccion'.
create or replace function reservar_reintento(p_ronda_id uuid) returns boolean
language plpgsql as $$
declare
  v_filas int;
begin
  update rondas set estado = 'seleccionando', actualizada_en = now()
    where id = p_ronda_id and estado = 'error_seleccion';
  get diagnostics v_filas = row_count;
  return v_filas = 1;
end $$;
