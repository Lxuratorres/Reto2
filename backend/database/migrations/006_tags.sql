-- =====================================================================
-- Heroica Verde · 006 · Tags NFC/RFID en carnets y sacos
-- La API lo aplica sola al arrancar. Se puede correr varias veces.
-- Un carnet o saco se identifica con su QR, con su tag o con los dos.
-- =====================================================================
alter table codigos_qr
  add column if not exists tag_uid text unique check (tag_uid ~ '^[0-9A-Z]{4,32}$');
