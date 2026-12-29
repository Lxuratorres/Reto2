-- =====================================================================
-- Heroica Verde · 007 · Precios y bonos propios de cada centro
-- La API lo aplica sola al arrancar. Se puede correr varias veces.
-- Sin fila propia, el centro usa el precio y el bono generales que fija el administrador.
-- =====================================================================
create table if not exists acopio_precios (
  acopio_id       uuid not null references organizaciones(id) on delete cascade,
  material        material_plastico not null,
  grado           grado_material not null,
  precio_kg       integer not null check (precio_kg > 0),
  actualizado_por uuid references usuarios(id) on delete set null,
  actualizado_en  timestamptz not null default now(),
  primary key (acopio_id, material, grado)
);

create table if not exists acopio_bonos (
  acopio_id       uuid not null references organizaciones(id) on delete cascade,
  zona_id         uuid not null references zonas(id) on delete cascade,
  bono_kg         integer not null check (bono_kg >= 0),   -- 0 = esa zona no paga bono en este centro
  actualizado_por uuid references usuarios(id) on delete set null,
  actualizado_en  timestamptz not null default now(),
  primary key (acopio_id, zona_id)
);

-- Quién cambió el nivel cuando no viene de un reporte validado
alter table zona_niveles add column if not exists usuario_id uuid references usuarios(id) on delete set null;

alter table acopio_precios enable row level security;
alter table acopio_bonos   enable row level security;
