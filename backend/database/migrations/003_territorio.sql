-- =====================================================================
-- Heroica Verde · 003 · Territorio y reportes
-- Correr DESPUÉS de 002_acceso.sql.
--   1. Referencia del lugar en los reportes ("junto al puente peatonal").
--   2. Varias fotos por vuelo de dron se guardan como fotos del reporte (ya existía
--      reporte_fotos); aquí solo se agrega el nivel que vio el admin en el vuelo.
--   3. La vista del mapa cuenta solo reportes VALIDADOS de los últimos 7 días,
--      como pide la tabla "Reportes últimos 7 días" del admin.
-- =====================================================================

alter table reportes
  add column referencia text check (char_length(referencia) <= 120);

alter table vuelos_dron
  add column nivel smallint check (nivel between 1 and 5);

create or replace view v_zonas_publicas with (security_invoker = true) as
select z.id, z.nombre, z.tipo, z.latitud, z.longitud, z.nivel_actual,
       z.kg_linea_base, z.kg_actuales, z.nivel_actualizado_en,
       case when z.kg_linea_base > 0
            then round(100 * (z.kg_linea_base - z.kg_actuales) / z.kg_linea_base)
       end as reduccion_pct,
       (select count(*) from reportes r
         where r.zona_id = z.id and r.estado in ('en_recoleccion', 'limpio')
           and r.revisado_en > now() - interval '7 days') as reportes_7_dias
from zonas z
where z.activa;
