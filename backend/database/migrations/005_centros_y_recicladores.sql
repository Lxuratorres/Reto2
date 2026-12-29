-- =====================================================================
-- Heroica Verde · 005 · Centros de aprovechamiento y recicladores con cuenta
-- La API lo aplica sola al arrancar (app/core/migraciones.py). Se puede correr varias veces.
--   1. El centro se inscribe solo, sube sus documentos y el admin lo valida.
--   2. Cada lote que se vende lleva su producto (presentación, precio) y su certificado.
--   3. El saco deja rastro: por dónde pasó y de qué zona salió realmente el material.
--   4. La persona recicladora puede tener cuenta propia y pedir entrar a un centro.
-- Solo agrega cosas: los datos que ya existen siguen igual.
-- =====================================================================

alter type rol_usuario add value if not exists 'reciclador';

-- El valor nuevo del enum no se puede usar en la misma transacción: por eso se compara como texto
alter table usuarios drop constraint if exists ck_usuario_organizacion;
alter table usuarios add constraint ck_usuario_organizacion check (
  rol::text in ('comunidad', 'admin', 'reciclador') or organizacion_id is not null
);

-- ---- 1. Centros ------------------------------------------------------------------
create sequence if not exists seq_centro start 1;

-- Los centros que ya existían los creó el administrador: quedan aprobados
alter table organizaciones
  add column if not exists codigo               text unique,
  add column if not exists estado_validacion    text not null default 'aprobado'
                           check (estado_validacion in ('pendiente', 'aprobado', 'rechazado')),
  add column if not exists motivo_validacion    text,
  add column if not exists validado_por         uuid references usuarios(id) on delete set null,
  add column if not exists validado_en          timestamptz,
  add column if not exists representante        text,
  add column if not exists telefono             text,
  add column if not exists correo               text,
  add column if not exists horario              text,
  add column if not exists latitud              numeric(9,6),
  add column if not exists longitud             numeric(9,6),
  add column if not exists materiales_recibidos text;

create or replace function fn_codigo_centro() returns trigger
language plpgsql as $$
begin
  if new.tipo = 'acopio' and new.codigo is null then
    new.codigo := 'CAP-' || lpad(nextval('seq_centro')::text, 4, '0');
  end if;
  return new;
end $$;
drop trigger if exists trg_organizaciones_codigo on organizaciones;
create trigger trg_organizaciones_codigo before insert on organizaciones
  for each row execute function fn_codigo_centro();
update organizaciones set codigo = 'CAP-' || lpad(nextval('seq_centro')::text, 4, '0')
 where tipo = 'acopio' and codigo is null;

create table if not exists organizacion_documentos (
  id               uuid primary key default gen_random_uuid(),
  organizacion_id  uuid not null references organizaciones(id) on delete cascade,
  tipo             text not null check (tipo in ('rut', 'camara_comercio', 'cedula_representante',
                                                 'registro_eca', 'uso_suelo', 'calibracion_bascula', 'otro')),
  nombre_archivo   text not null,
  ruta             text not null,          -- almacén privado: solo se descarga por la API
  subido_por       uuid references usuarios(id) on delete set null,
  creado_en        timestamptz not null default now()
);
create index if not exists ix_organizacion_documentos on organizacion_documentos(organizacion_id, creado_en desc);

-- ---- 2. Productos y certificados de lote -------------------------------------------
alter table lotes
  add column if not exists nombre       text,
  add column if not exists presentacion text not null default 'clasificado'
                           check (presentacion in ('clasificado', 'compactado', 'molido', 'pellet', 'reutilizable')),
  add column if not exists descripcion  text,
  add column if not exists foto_ruta    text,
  add column if not exists precio_kg    integer check (precio_kg >= 0);   -- venta a empresas; null = a convenir

create table if not exists lote_certificados (
  lote_id         uuid primary key references lotes(id) on delete cascade,
  numero          text not null,
  emisor          text not null,
  fecha_emision   date not null,
  nombre_archivo  text not null,
  ruta            text not null,
  huella_sha256   text not null,           -- para comprobar que el archivo no cambió
  subido_por      uuid references usuarios(id) on delete set null,
  creado_en       timestamptz not null default now()
);

-- ---- 3. Rastro del saco ---------------------------------------------------------------
create table if not exists saco_rastreos (
  id              bigserial primary key,
  salida_id       uuid not null references salidas_saco(id) on delete cascade,
  estado          text not null check (estado in ('recolectando', 'lleno', 'en_camino', 'novedad')),
  zona_id         uuid references zonas(id) on delete set null,
  latitud         numeric(9,6),
  longitud        numeric(9,6),
  nota            text check (char_length(nota) <= 160),
  registrado_por  uuid references usuarios(id) on delete set null,
  creado_en       timestamptz not null default now()
);
create index if not exists ix_saco_rastreos on saco_rastreos(salida_id, creado_en);

-- ---- 4. Recicladores con cuenta ----------------------------------------------------------
alter table recicladores
  add column if not exists usuario_id            uuid unique references usuarios(id) on delete set null,
  add column if not exists acopio_solicitado_id  uuid references organizaciones(id) on delete set null,
  add column if not exists solicitado_en         timestamptz;
create index if not exists ix_recicladores_solicitud on recicladores(acopio_solicitado_id)
  where acopio_solicitado_id is not null;
create index if not exists ix_entregas_acopio on entregas(acopio_id, creado_en desc);

alter table organizacion_documentos enable row level security;
alter table lote_certificados       enable row level security;
alter table saco_rastreos           enable row level security;
