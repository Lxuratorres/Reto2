-- =====================================================================
-- Heroica Verde · 002 · Identidad y acceso
-- Correr DESPUÉS de 001_esquema_inicial.sql y 001_catalogos.sql.
--   1. El rol "empresa_aliada" pasa a llamarse "empresa", igual que en el front.
--   2. Bloqueo temporal de la cuenta tras varios intentos fallidos de login.
--   3. Obligar a cambiar la contraseña inicial que pone el admin.
-- =====================================================================

alter type rol_usuario rename value 'empresa_aliada' to 'empresa';

alter table usuarios
  add column intentos_fallidos   smallint    not null default 0,
  add column bloqueado_hasta     timestamptz,
  add column debe_cambiar_password boolean   not null default false,
  add column password_cambiada_en  timestamptz;

-- Las cuentas que crea el admin arrancan con contraseña temporal
comment on column usuarios.debe_cambiar_password is
  'true cuando el admin creó la cuenta; el usuario debe cambiarla en su primer ingreso';
