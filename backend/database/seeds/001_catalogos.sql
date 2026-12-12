-- =====================================================================
-- Heroica Verde · Datos iniciales (catálogos y configuración)
-- Se cargan una sola vez, después de 001_esquema_inicial.sql.
-- Los valores salen de las pantallas del front (zonas piloto, precios por kg).
-- =====================================================================

-- Barrios que se ofrecen en el registro ("Barrio o zona donde vives")
insert into barrios (nombre, latitud, longitud) values
  ('Barrio Chino',      10.398170, -75.486420),
  ('Bocagrande',        10.401500, -75.555680),
  ('Caño Juan Angola',  10.437000, -75.531000),
  ('Castillogrande',    10.392000, -75.553000),
  ('Centro Histórico',  10.428320, -75.526650),
  ('Crespo',            10.440020, -75.517130),
  ('El Bosque',         10.394160, -75.513880),
  ('El Pozón',          10.413000, -75.470000),
  ('Getsemaní',         10.420550, -75.537500),
  ('La Boquilla',       10.480490, -75.489390),
  ('Mamonal',           10.330000, -75.500000),
  ('Manga',             10.408900, -75.528610),
  ('Olaya Herrera',     10.407920, -75.458130),
  ('Pie de la Popa',    10.408900, -75.500260),
  ('Ternera',           10.363820, -75.505040),
  ('Tierrabomba',       10.356330, -75.575200),
  ('Zaragocilla',       10.382710, -75.499370)
on conflict (nombre) do nothing;

-- Cinco zonas piloto monitoreadas
insert into zonas (nombre, tipo, latitud, longitud, kg_linea_base, kg_actuales, nivel_actual, nivel_actualizado_en) values
  ('Caño Juan Angola',       'cano',   10.420600, -75.537000, 820, 320, 5, now()),
  ('Playa de Marbella',      'playa',  10.442000, -75.535000, 500, 150, 4, now()),
  ('Bocagrande',             'barrio', 10.400500, -75.555500, 420, 190, 3, now()),
  ('La Boquilla',            'playa',  10.480500, -75.489000, 360, 210, 2, now()),
  ('Muelle de La Bodeguita', 'muelle', 10.420000, -75.548000, 210,  95, 1, now())
on conflict (nombre) do nothing;

insert into zona_niveles (zona_id, nivel)
select id, nivel_actual from zonas where nivel_actual is not null;

-- Precios por kg que recibe la persona recicladora (pantalla Admin · Precios por kg)
insert into precios_material (material, grado, precio_kg) values
  ('PET', 'A', 1530), ('PET', 'B', 1530),
  ('HDPE', 'A', 1700), ('HDPE', 'B', 1700),
  ('PP', 'A', 1530), ('PP', 'B', 1530),
  ('Mixto', 'A', 1105), ('Mixto', 'B', 1105),
  ('Flexible', 'A', 1105), ('Flexible', 'B', 1105)
on conflict (material, grado) do nothing;

insert into parametros (clave, valor, descripcion) values
  ('bono_zona_kg', 200, 'COP extra por kg de material Grado B de zonas nivel 4 y 5'),
  ('nivel_minimo_bono', 4, 'Nivel desde el que una zona da bono'),
  ('reportes_beneficio_comunidad', 10, 'Reportes verificados para el siguiente beneficio de comunidad')
on conflict (clave) do nothing;
