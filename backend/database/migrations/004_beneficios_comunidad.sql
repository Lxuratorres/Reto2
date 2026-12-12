-- =====================================================================
-- Heroica Verde · 004 · Premios de la comunidad
-- La API lo aplica sola al arrancar (app/core/migraciones.py). Se puede correr varias veces.
-- Los reportes verificados se convierten en premios: cada premio pide un número de reportes.
-- =====================================================================

insert into beneficios (destinatario, tipo, nombre, descripcion, imagen_ruta, reportes_requeridos, cupos, vigente_hasta, estado)
select 'comunidad', v.tipo::tipo_beneficio, v.nombre, v.descripcion, v.imagen, v.reportes, v.cupos, date '2027-12-31', 'activo'
from (values
  ('otro',         'Un huerto en casa',     'Jardinera de hierbas',        '/premio-huerto.webp',   5, 200),
  ('alimentacion', 'Un mercado para casa',  'Productos frescos y locales', '/premio-mercado.webp', 10, 150),
  ('otro',         'Una nueva ruta',        'Bicicleta urbana',            '/premio-bici.webp',    25,  20)
) as v(tipo, nombre, descripcion, imagen, reportes, cupos)
where not exists (
  select 1 from beneficios b where b.destinatario = 'comunidad' and b.nombre = v.nombre
);
