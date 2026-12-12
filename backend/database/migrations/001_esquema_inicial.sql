-- =====================================================================
-- Heroica Verde · Esquema inicial de base de datos (PostgreSQL 15+ / Supabase)
-- ---------------------------------------------------------------------
-- Cómo cargarlo:
--   * Supabase: SQL Editor -> pegar este archivo -> Run
--     (o `supabase db push` si se usa la CLI, copiándolo a supabase/migrations)
--   * Local:    psql "$DATABASE_URL" -f database/migrations/001_esquema_inicial.sql
--
-- Módulos:
--   1. Usuarios, organizaciones y catálogos
--   2. Zonas y reportes (comunidad y dron)
--   3. Recicladores, grupos, códigos QR y sacos
--   4. Recepción de material en el acopio (entregas) y precios
--   5. Lotes, pedidos y trazabilidad (marketplace)
--   6. Beneficios, retos colectivos y material listo (empresas aliadas)
--   7. Vistas para indicadores
--   8. Seguridad (RLS)
-- =====================================================================

create extension if not exists pgcrypto;   -- gen_random_uuid()
create extension if not exists citext;     -- correos sin distinguir mayúsculas

-- ---------------------------------------------------------------------
-- Tipos enumerados
-- ---------------------------------------------------------------------
create type rol_usuario as enum (
  'comunidad',        -- se registra solo desde la web
  'admin',            -- los demás roles los crea el administrador
  'acopio',
  'empresa_aliada',
  'transformadora',
  'alcaldia'
);

create type tipo_organizacion as enum ('acopio', 'empresa_aliada', 'transformadora', 'alcaldia');
create type categoria_empresa as enum ('hotel', 'comercio', 'otro');

create type tipo_zona as enum ('playa', 'cano', 'canal', 'barrio', 'muelle', 'turistica');

create type fuente_reporte as enum ('comunidad', 'dron');
create type estado_reporte as enum ('en_revision', 'rechazado', 'en_recoleccion', 'limpio');
create type tipo_residuo as enum ('pet', 'rigido', 'empaques', 'icopor', 'redes');
create type estado_vuelo as enum ('pendiente', 'validada', 'rechazada');

create type tipo_grupo as enum ('asociacion', 'cuadrilla', 'comunidad');
create type tipo_codigo_qr as enum ('carnet', 'saco');
create type estado_codigo_qr as enum ('sin_asignar', 'asignado', 'danado');

create type material_plastico as enum ('PET', 'HDPE', 'PP', 'Mixto', 'Flexible');
create type grado_material as enum ('A', 'B');   -- A: hotel/comercio · B: playa, caño, canal, turística
create type origen_material as enum ('playa', 'cano_canal', 'zona_turistica', 'hotel', 'comercio');
create type motivo_rechazo_material as enum ('mojado', 'con_arena', 'no_es_plastico', 'otro');

create type estado_lote as enum ('recolectado', 'verificado', 'publicado', 'reservado', 'vendido', 'entregado');
create type estado_pedido as enum ('enviado', 'en_preparacion', 'reservado', 'vendido', 'entregado', 'cancelado');

create type tipo_beneficio as enum ('alimentacion', 'dinero', 'bono', 'ropa', 'conectividad', 'datos_moviles', 'salud', 'otro');
create type destinatario_beneficio as enum ('reciclador', 'comunidad');
create type estado_beneficio as enum ('borrador', 'activo', 'cerrado');
create type estado_reto as enum ('borrador', 'publicado', 'cerrado');
create type estado_publicacion as enum ('publicado', 'asignado', 'recogido', 'cancelado');

-- ---------------------------------------------------------------------
-- Utilidades
-- ---------------------------------------------------------------------
create or replace function fn_actualizar_timestamp() returns trigger
language plpgsql as $$
begin
  new.actualizado_en := now();
  return new;
end $$;

-- Secuencias para los códigos legibles que muestra el front (REP-086, HV-24031, ...)
create sequence seq_reporte  start 1;
create sequence seq_vuelo    start 1;
create sequence seq_entrega  start 1;
create sequence seq_lote     start 24001;
create sequence seq_pedido   start 2001;

-- =====================================================================
-- 1. Usuarios, organizaciones y catálogos
-- =====================================================================
create table barrios (
  id          smallserial primary key,
  nombre      text not null unique,
  latitud     numeric(9,6),
  longitud    numeric(9,6)
);

create table zonas (
  id                    uuid primary key default gen_random_uuid(),
  nombre                text not null unique,
  tipo                  tipo_zona not null,
  latitud               numeric(9,6),
  longitud              numeric(9,6),
  kg_linea_base         numeric(10,2) not null default 0 check (kg_linea_base >= 0),
  kg_actuales           numeric(10,2) not null default 0 check (kg_actuales >= 0),
  nivel_actual          smallint check (nivel_actual between 1 and 5),   -- null = sin nivel asignado
  nivel_actualizado_en  timestamptz,
  activa                boolean not null default true,
  creado_en             timestamptz not null default now(),
  actualizado_en        timestamptz not null default now()
);
create trigger trg_zonas_ts before update on zonas for each row execute function fn_actualizar_timestamp();

create table organizaciones (
  id              uuid primary key default gen_random_uuid(),
  nombre          text not null,
  nit             text unique,
  tipo            tipo_organizacion not null,
  categoria       categoria_empresa,                -- solo para empresa_aliada (hotel / comercio)
  direccion       text,
  zona_id         uuid references zonas(id) on delete set null,
  activa          boolean not null default true,
  creado_en       timestamptz not null default now(),
  actualizado_en  timestamptz not null default now(),
  constraint ck_categoria_solo_empresa check (categoria is null or tipo = 'empresa_aliada')
);
create trigger trg_organizaciones_ts before update on organizaciones for each row execute function fn_actualizar_timestamp();

create table usuarios (
  id                  uuid primary key default gen_random_uuid(),
  nombre              text not null,
  documento           text not null unique,              -- cédula (persona) o NIT (empresa)
  celular             text not null unique check (celular ~ '^[0-9]{10}$'),
  correo              citext unique,                     -- opcional para comunidad
  password_hash       text not null,
  rol                 rol_usuario not null default 'comunidad',
  barrio_id           smallint references barrios(id) on delete set null,
  organizacion_id     uuid references organizaciones(id) on delete restrict,
  activo              boolean not null default true,
  acepto_terminos_en  timestamptz,
  ultimo_ingreso_en   timestamptz,
  creado_por          uuid references usuarios(id) on delete set null,   -- admin que lo creó (roles internos)
  creado_en           timestamptz not null default now(),
  actualizado_en      timestamptz not null default now(),
  -- Los roles que pertenecen a una organización deben tenerla
  constraint ck_usuario_organizacion check (
    (rol in ('comunidad', 'admin')) or organizacion_id is not null
  )
);
create index ix_usuarios_rol on usuarios(rol);
create trigger trg_usuarios_ts before update on usuarios for each row execute function fn_actualizar_timestamp();

-- =====================================================================
-- 2. Zonas y reportes
-- =====================================================================
create table vuelos_dron (
  id              uuid primary key default gen_random_uuid(),
  codigo          text not null unique default ('DRN-' || lpad(nextval('seq_vuelo')::text, 3, '0')),
  zona_id         uuid not null references zonas(id) on delete restrict,
  estado          estado_vuelo not null default 'pendiente',
  subido_por      uuid references usuarios(id) on delete set null,
  creado_en       timestamptz not null default now()
);

create table reportes (
  id              uuid primary key default gen_random_uuid(),
  codigo          text not null unique default ('REP-' || lpad(nextval('seq_reporte')::text, 3, '0')),
  zona_id         uuid references zonas(id) on delete restrict,       -- detectada por GPS o elegida
  barrio_id       smallint references barrios(id) on delete set null,
  usuario_id      uuid references usuarios(id) on delete set null,    -- null si viene de dron
  vuelo_id        uuid references vuelos_dron(id) on delete cascade,
  fuente          fuente_reporte not null,
  nivel           smallint not null check (nivel between 1 and 5),
  latitud         numeric(9,6),
  longitud        numeric(9,6),
  estado          estado_reporte not null default 'en_revision',
  motivo_rechazo  text,
  revisado_por    uuid references usuarios(id) on delete set null,
  revisado_en     timestamptz,
  creado_en       timestamptz not null default now(),
  actualizado_en  timestamptz not null default now(),
  constraint ck_reporte_origen check (
    (fuente = 'comunidad' and usuario_id is not null and vuelo_id is null) or
    (fuente = 'dron' and vuelo_id is not null)
  ),
  constraint ck_reporte_lugar check (zona_id is not null or barrio_id is not null),
  constraint ck_reporte_rechazo check (estado <> 'rechazado' or motivo_rechazo is not null)
);
create index ix_reportes_estado on reportes(estado);
create index ix_reportes_usuario on reportes(usuario_id, creado_en desc);
create index ix_reportes_zona on reportes(zona_id, creado_en desc);
create trigger trg_reportes_ts before update on reportes for each row execute function fn_actualizar_timestamp();

create table reporte_fotos (
  id          uuid primary key default gen_random_uuid(),
  reporte_id  uuid not null references reportes(id) on delete cascade,
  ruta        text not null,                -- ruta dentro del bucket de Storage
  creado_en   timestamptz not null default now()
);
create index ix_reporte_fotos_reporte on reporte_fotos(reporte_id);

create table reporte_residuos (
  reporte_id  uuid not null references reportes(id) on delete cascade,
  residuo     tipo_residuo not null,
  primary key (reporte_id, residuo)
);

-- Historial de niveles por zona: alimenta "días que tarda una zona roja en bajar"
create table zona_niveles (
  id          bigserial primary key,
  zona_id     uuid not null references zonas(id) on delete cascade,
  nivel       smallint not null check (nivel between 1 and 5),
  reporte_id  uuid references reportes(id) on delete set null,
  creado_en   timestamptz not null default now()
);
create index ix_zona_niveles_zona on zona_niveles(zona_id, creado_en desc);

-- =====================================================================
-- 3. Recicladores, grupos, códigos QR y sacos
-- =====================================================================
create table codigos_qr (
  id          uuid primary key default gen_random_uuid(),
  codigo      text not null unique,          -- ID-REC-201 / CTG-SAC-015
  tipo        tipo_codigo_qr not null,
  estado      estado_codigo_qr not null default 'sin_asignar',
  acopio_id   uuid references organizaciones(id) on delete set null,
  creado_por  uuid references usuarios(id) on delete set null,
  creado_en   timestamptz not null default now(),
  constraint ck_formato_codigo check (
    (tipo = 'carnet' and codigo ~ '^ID-REC-[0-9]{3,}$') or
    (tipo = 'saco'   and codigo ~ '^CTG-SAC-[0-9]{3,}$')
  )
);

create table grupos (
  id              uuid primary key default gen_random_uuid(),
  nombre          text not null unique,
  tipo            tipo_grupo not null,
  zona_id         uuid references zonas(id) on delete set null,
  acopio_id       uuid references organizaciones(id) on delete set null,
  creado_en       timestamptz not null default now()
);

-- Las personas recicladoras NO son usuarios: no tienen celular ni internet.
-- Las registra el operador del acopio y se identifican con el carnet QR.
create table recicladores (
  id                 uuid primary key default gen_random_uuid(),
  nombre             text not null,             -- "Nombre o apodo · obligatorio"
  apodo              text,
  documento          text unique,               -- se puede completar después
  telefono_familiar  text,
  foto_ruta          text,                      -- foto del rostro (Storage)
  carnet_id          uuid unique references codigos_qr(id) on delete set null,
  grupo_id           uuid references grupos(id) on delete set null,   -- un solo grupo a la vez
  acopio_id          uuid references organizaciones(id) on delete set null,
  zona_habitual_id   uuid references zonas(id) on delete set null,
  activo             boolean not null default true,
  registrado_por     uuid references usuarios(id) on delete set null,
  creado_en          timestamptz not null default now(),
  actualizado_en     timestamptz not null default now()
);
create index ix_recicladores_grupo on recicladores(grupo_id);
create trigger trg_recicladores_ts before update on recicladores for each row execute function fn_actualizar_timestamp();

-- Material listo para recoger que publican hoteles y comercios ("Puntos limpios")
create table publicaciones_material (
  id               uuid primary key default gen_random_uuid(),
  organizacion_id  uuid not null references organizaciones(id) on delete cascade,
  materiales       material_plastico[] not null check (cardinality(materiales) > 0),
  kg_aproximados   numeric(10,2) check (kg_aproximados > 0),
  bolsas           integer check (bolsas > 0),
  direccion        text not null,
  horario          text not null,
  foto_ruta        text,
  estado           estado_publicacion not null default 'publicado',
  kg_verificados   numeric(10,2),
  publicado_por    uuid references usuarios(id) on delete set null,
  creado_en        timestamptz not null default now(),
  actualizado_en   timestamptz not null default now(),
  constraint ck_cantidad check (kg_aproximados is not null or bolsas is not null)
);
create trigger trg_publicaciones_ts before update on publicaciones_material for each row execute function fn_actualizar_timestamp();

-- Salida de un saco: el reciclador sale del acopio con un saco y un destino
create table salidas_saco (
  id                uuid primary key default gen_random_uuid(),
  saco_id           uuid not null references codigos_qr(id) on delete restrict,
  reciclador_id     uuid not null references recicladores(id) on delete restrict,
  acopio_id         uuid not null references organizaciones(id) on delete restrict,
  zona_destino_id   uuid references zonas(id) on delete set null,
  publicacion_id    uuid references publicaciones_material(id) on delete set null,  -- destino punto limpio
  operador_id       uuid references usuarios(id) on delete set null,
  entregado_en      timestamptz not null default now(),
  devuelto_en       timestamptz,
  constraint ck_destino check (zona_destino_id is not null or publicacion_id is not null)
);
-- Un reciclador no puede tener dos sacos activos y un saco no puede salir dos veces
create unique index ux_saco_activo_reciclador on salidas_saco(reciclador_id) where devuelto_en is null;
create unique index ux_saco_activo on salidas_saco(saco_id) where devuelto_en is null;

-- =====================================================================
-- 4. Recepción de material y precios
-- =====================================================================
create table precios_material (
  material        material_plastico not null,
  grado           grado_material not null,
  precio_kg       integer not null check (precio_kg >= 0),   -- COP por kg que recibe el reciclador
  actualizado_por uuid references usuarios(id) on delete set null,
  actualizado_en  timestamptz not null default now(),
  primary key (material, grado)
);

-- Parámetros generales editables por el admin (p. ej. bono de zona)
create table parametros (
  clave           text primary key,
  valor           numeric not null,
  descripcion     text,
  actualizado_por uuid references usuarios(id) on delete set null,
  actualizado_en  timestamptz not null default now()
);

create table entregas (
  id                uuid primary key default gen_random_uuid(),
  codigo            text not null unique default ('ENT-' || lpad(nextval('seq_entrega')::text, 5, '0')),
  salida_saco_id    uuid unique references salidas_saco(id) on delete set null,
  reciclador_id     uuid not null references recicladores(id) on delete restrict,
  acopio_id         uuid not null references organizaciones(id) on delete restrict,
  operador_id       uuid references usuarios(id) on delete set null,
  origen            origen_material not null,
  grado             grado_material not null,
  zona_id           uuid references zonas(id) on delete set null,      -- de dónde viene el material
  publicacion_id    uuid references publicaciones_material(id) on delete set null,
  grupo_id          uuid references grupos(id) on delete set null,     -- foto del grupo al momento de entregar
  foto_bascula_ruta text,
  bono_zona         integer not null default 0,
  bono_reto         integer not null default 0,
  total_pagado      integer not null default 0,
  pagado_en         timestamptz,
  creado_en         timestamptz not null default now(),
  -- Hotel y comercio pueden ser A o B (el operador baja a B si llega sucio); el resto siempre es B
  constraint ck_grado_origen check (grado = 'B' or origen in ('hotel', 'comercio'))
);
create index ix_entregas_reciclador on entregas(reciclador_id, creado_en desc);
create index ix_entregas_grupo on entregas(grupo_id, creado_en);

create table entrega_lineas (
  id              uuid primary key default gen_random_uuid(),
  entrega_id      uuid not null references entregas(id) on delete cascade,
  material        material_plastico not null,
  kg              numeric(10,2) not null check (kg >= 0),
  aceptado        boolean not null default true,
  motivo_rechazo  motivo_rechazo_material,
  precio_kg       integer not null default 0,     -- precio congelado al momento de la entrega
  subtotal        integer generated always as (case when aceptado then round(kg * precio_kg)::integer else 0 end) stored,
  constraint ck_rechazo check (aceptado or motivo_rechazo is not null)
);
create index ix_entrega_lineas_entrega on entrega_lineas(entrega_id);

-- =====================================================================
-- 5. Lotes, pedidos y trazabilidad
-- =====================================================================
create table pedidos (
  id                   uuid primary key default gen_random_uuid(),
  codigo               text not null unique default ('PED-' || nextval('seq_pedido')::text),
  transformadora_id    uuid not null references organizaciones(id) on delete restrict,
  acopio_id            uuid references organizaciones(id) on delete set null,
  material             material_plastico not null,
  grado                grado_material not null,
  kg                   numeric(10,2) not null check (kg > 0),
  fecha_deseada        date not null,
  estado               estado_pedido not null default 'enviado',
  kg_recibidos         numeric(10,2),
  kg_aceptados_planta  numeric(10,2),
  recibido_en          timestamptz,
  creado_por           uuid references usuarios(id) on delete set null,
  creado_en            timestamptz not null default now(),
  actualizado_en       timestamptz not null default now(),
  constraint ck_recepcion check (kg_aceptados_planta is null or kg_aceptados_planta <= kg_recibidos)
);
create index ix_pedidos_estado on pedidos(estado);
create trigger trg_pedidos_ts before update on pedidos for each row execute function fn_actualizar_timestamp();

-- Un lote nunca mezcla materiales ni grados (material y grado son columnas únicas del lote)
create table lotes (
  id                   uuid primary key default gen_random_uuid(),
  codigo               text not null unique default ('HV-' || nextval('seq_lote')::text),
  acopio_id            uuid not null references organizaciones(id) on delete restrict,
  material             material_plastico not null,
  grado                grado_material not null,
  kg                   numeric(10,2) not null check (kg > 0),
  estado               estado_lote not null default 'verificado',
  destino_recomendado  text generated always as (
                         case when grado = 'A' then 'Envases o pellet' else 'Madera plástica o construcción' end
                       ) stored,
  pedido_id            uuid references pedidos(id) on delete set null,
  creado_por           uuid references usuarios(id) on delete set null,
  creado_en            timestamptz not null default now(),
  actualizado_en       timestamptz not null default now()
);
create index ix_lotes_estado on lotes(estado, material, grado);
create trigger trg_lotes_ts before update on lotes for each row execute function fn_actualizar_timestamp();

-- Qué kilos de qué entregas componen cada lote (trazabilidad hasta el reciclador y la zona)
create table lote_lineas (
  lote_id            uuid not null references lotes(id) on delete cascade,
  entrega_linea_id   uuid not null references entrega_lineas(id) on delete restrict,
  kg                 numeric(10,2) not null check (kg > 0),
  primary key (lote_id, entrega_linea_id)
);

-- Historial público del QR del lote (Recolectado -> ... -> Entregado)
create table lote_eventos (
  id           bigserial primary key,
  lote_id      uuid not null references lotes(id) on delete cascade,
  estado       estado_lote not null,
  lugar        text,
  actor        text,                            -- texto público: "Operador de acopio", "Transformadora Marea"
  usuario_id   uuid references usuarios(id) on delete set null,
  creado_en    timestamptz not null default now()
);
create index ix_lote_eventos_lote on lote_eventos(lote_id, creado_en);

-- =====================================================================
-- 6. Beneficios, retos colectivos
-- =====================================================================
create table beneficios (
  id                   uuid primary key default gen_random_uuid(),
  organizacion_id      uuid references organizaciones(id) on delete cascade,  -- null = de Heroica Verde
  destinatario         destinatario_beneficio not null default 'reciclador',
  tipo                 tipo_beneficio not null,
  nombre               text not null,
  descripcion          text,
  imagen_ruta          text,
  kg_requeridos        numeric(10,2) check (kg_requeridos > 0),      -- recicladores
  reportes_requeridos  integer check (reportes_requeridos > 0),      -- comunidad
  cupos                integer not null check (cupos > 0),
  zona_id              uuid references zonas(id) on delete set null, -- null = todas las zonas
  vigente_hasta        date not null,
  estado               estado_beneficio not null default 'borrador',
  creado_por           uuid references usuarios(id) on delete set null,
  creado_en            timestamptz not null default now(),
  constraint ck_requisito check (
    (destinatario = 'reciclador' and kg_requeridos is not null) or
    (destinatario = 'comunidad' and reportes_requeridos is not null)
  )
);

create table beneficio_entregas (
  id               uuid primary key default gen_random_uuid(),
  beneficio_id     uuid not null references beneficios(id) on delete restrict,
  reciclador_id    uuid references recicladores(id) on delete restrict,
  usuario_id       uuid references usuarios(id) on delete restrict,
  kg_consumidos    numeric(10,2) not null default 0,
  entregado_por    uuid references usuarios(id) on delete set null,
  creado_en        timestamptz not null default now(),
  constraint ck_un_destinatario check ((reciclador_id is null) <> (usuario_id is null))
);
create index ix_beneficio_entregas_beneficio on beneficio_entregas(beneficio_id);

create table retos (
  id                  uuid primary key default gen_random_uuid(),
  organizacion_id     uuid not null references organizaciones(id) on delete cascade,
  nombre              text not null,
  kg_objetivo         numeric(10,2) not null check (kg_objetivo > 0),   -- por grupo
  fecha_inicio        date not null,
  fecha_limite        date not null,
  zona_id             uuid references zonas(id) on delete set null,      -- null = todas
  abierto_a_todos     boolean not null default true,
  max_grupos          integer check (max_grupos > 0),
  premio_por_persona  boolean not null default true,  -- true: uno por participante · false: uno para el grupo
  premio_descripcion  text not null,
  cupos               integer check (cupos > 0),
  estado              estado_reto not null default 'publicado',
  creado_por          uuid references usuarios(id) on delete set null,
  creado_en           timestamptz not null default now(),
  constraint ck_fechas check (fecha_limite >= fecha_inicio)
);

create table reto_patrocinadores (
  reto_id          uuid not null references retos(id) on delete cascade,
  organizacion_id  uuid not null references organizaciones(id) on delete cascade,
  primary key (reto_id, organizacion_id)
);

create table reto_grupos (
  reto_id      uuid not null references retos(id) on delete cascade,
  grupo_id     uuid not null references grupos(id) on delete cascade,
  invitado     boolean not null default false,     -- cuando el reto no es abierto a todos
  inscrito_en  timestamptz,
  cumplido_en  timestamptz,
  primary key (reto_id, grupo_id)
);

-- =====================================================================
-- 7. Vistas para indicadores
-- =====================================================================

-- Mapa público: zonas activas con su nivel y la reducción frente a la línea base
create view v_zonas_publicas with (security_invoker = true) as
select z.id, z.nombre, z.tipo, z.latitud, z.longitud, z.nivel_actual,
       z.kg_linea_base, z.kg_actuales, z.nivel_actualizado_en,
       case when z.kg_linea_base > 0
            then round(100 * (z.kg_linea_base - z.kg_actuales) / z.kg_linea_base)
       end as reduccion_pct,
       (select count(*) from reportes r
         where r.zona_id = z.id and r.estado <> 'rechazado'
           and r.creado_en > now() - interval '7 days') as reportes_7_dias
from zonas z
where z.activa;

-- Inventario verificado sin lotear, por acopio, material y grado
create view v_inventario_disponible with (security_invoker = true) as
select e.acopio_id, l.material, e.grado,
       sum(l.kg - coalesce(asig.kg, 0)) as kg_disponibles
from entrega_lineas l
join entregas e on e.id = l.entrega_id
left join (select entrega_linea_id, sum(kg) as kg from lote_lineas group by entrega_linea_id) asig
       on asig.entrega_linea_id = l.id
where l.aceptado
group by e.acopio_id, l.material, e.grado
having sum(l.kg - coalesce(asig.kg, 0)) > 0;

-- Saldo de kg de cada reciclador para beneficios individuales
create view v_saldo_reciclador with (security_invoker = true) as
select r.id as reciclador_id,
       coalesce(k.kg, 0) as kg_acumulados,
       coalesce(c.kg, 0) as kg_canjeados,
       coalesce(k.kg, 0) - coalesce(c.kg, 0) as kg_saldo
from recicladores r
left join (select e.reciclador_id, sum(l.kg) as kg
             from entregas e join entrega_lineas l on l.entrega_id = e.id
            where l.aceptado group by e.reciclador_id) k on k.reciclador_id = r.id
left join (select reciclador_id, sum(kg_consumidos) as kg
             from beneficio_entregas where reciclador_id is not null
            group by reciclador_id) c on c.reciclador_id = r.id;

-- Avance de cada grupo en cada reto: kg aceptados entregados por miembros dentro de las fechas
create view v_progreso_retos with (security_invoker = true) as
select rg.reto_id, rg.grupo_id, re.kg_objetivo,
       coalesce(sum(l.kg) filter (where l.aceptado), 0) as kg_logrados,
       least(100, round(100 * coalesce(sum(l.kg) filter (where l.aceptado), 0) / re.kg_objetivo)) as avance_pct
from reto_grupos rg
join retos re on re.id = rg.reto_id
left join entregas e on e.grupo_id = rg.grupo_id
      and e.creado_en::date between re.fecha_inicio and re.fecha_limite
      and (re.zona_id is null or e.zona_id = re.zona_id)
left join entrega_lineas l on l.entrega_id = e.id
where rg.inscrito_en is not null
group by rg.reto_id, rg.grupo_id, re.kg_objetivo;

-- Reportes de comunidad verificados por usuario (beneficios de comunidad)
create view v_reportes_usuario with (security_invoker = true) as
select usuario_id,
       count(*)                                         as enviados,
       count(*) filter (where estado in ('en_recoleccion','limpio')) as verificados,
       count(*) filter (where estado = 'limpio')        as limpios,
       count(*) filter (where creado_en > now() - interval '30 days') as ultimos_30_dias
from reportes
where fuente = 'comunidad'
group by usuario_id;

-- =====================================================================
-- 8. Seguridad
-- ---------------------------------------------------------------------
-- El front NO habla directo con la base: todo pasa por la API (FastAPI),
-- que se conecta con un usuario de servidor. En Supabase se activa RLS en
-- todas las tablas SIN políticas, así la llave pública (anon) no puede leer
-- ni escribir nada aunque alguien la encuentre.
-- =====================================================================
do $$
declare t record;
begin
  for t in select tablename from pg_tables where schemaname = 'public' loop
    execute format('alter table public.%I enable row level security', t.tablename);
  end loop;
end $$;
