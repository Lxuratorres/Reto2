"""Aplica solo, al arrancar la API, los archivos SQL nuevos de database/migrations (del 004 en adelante).

Los archivos 001 a 003 se corrieron a mano en Supabase. Los siguientes deben poder correrse
más de una vez sin dañar nada (insert ... where not exists, add column if not exists).
Si algo falla, la API arranca igual y el error queda en el registro.
"""

import logging
from pathlib import Path

from sqlalchemy import text

from app.core.config import get_settings
from app.core.database import engine

log = logging.getLogger("heroica.migraciones")
CARPETA = Path(__file__).resolve().parents[2] / "database" / "migrations"
PRIMERA_AUTOMATICA = 4


def aplicar_pendientes() -> None:
    if get_settings().entorno == "pruebas":   # las pruebas cargan el esquema completo por su cuenta
        return
    try:
        with engine.begin() as c:
            c.execute(text("select pg_advisory_xact_lock(hashtext('migraciones'))"))
            c.execute(text("create table if not exists migraciones_aplicadas "
                           "(archivo text primary key, aplicada_en timestamptz not null default now())"))
            c.execute(text("alter table migraciones_aplicadas enable row level security"))
            hechas = set(c.execute(text("select archivo from migraciones_aplicadas")).scalars())
            for archivo in sorted(CARPETA.glob("*.sql")):
                if int(archivo.name[:3]) < PRIMERA_AUTOMATICA or archivo.name in hechas:
                    continue
                c.exec_driver_sql(archivo.read_text(encoding="utf-8"))
                c.execute(text("insert into migraciones_aplicadas (archivo) values (:a)"), {"a": archivo.name})
                log.info("Migración aplicada: %s", archivo.name)
    except Exception:   # noqa: BLE001
        log.exception("No se pudieron aplicar las migraciones pendientes")
