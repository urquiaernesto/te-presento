-- 0020 · Ticket #3 Coincidencias (dueño: #3). STUBS: reemplazar cuerpos, conservar firmas.
--
-- datos_seleccion: lo único que ve el modelo. NUNCA nombre ni ubicación.
--   {"estado": text, "participantes": [{"id": uuid, "oferta": text, "necesidad": text}, ...]}
create or replace function datos_seleccion(p_ronda_id uuid) returns jsonb
language plpgsql stable as $$
begin
  raise exception 'not implemented: datos_seleccion (#3)';
end $$;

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
begin
  raise exception 'not implemented: guardar_seleccion (#3)';
end $$;

-- reservar_reintento: 'error_seleccion' -> 'seleccionando' (atómico). true solo para quien reservó.
create or replace function reservar_reintento(p_ronda_id uuid) returns boolean
language plpgsql as $$
begin
  raise exception 'not implemented: reservar_reintento (#3)';
end $$;
