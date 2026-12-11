-- La pantalla de la sala muestra qué se ofrece y qué se busca, sin nombre, ubicación ni quién fue elegido.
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
    'personas', (select count(*) from participantes),
    'tarjetas', coalesce((select jsonb_agg(jsonb_build_object('oferta', p.oferta, 'necesidad', p.necesidad) order by md5(p.id::text))
                          from participantes p, r where p.ronda_id = r.id), '[]'::jsonb)
  )
$$;
