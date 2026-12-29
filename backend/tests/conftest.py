"""Pruebas contra un PostgreSQL real.

Necesita un servidor PostgreSQL. Por defecto usa postgres@localhost:5432; cámbialo con
TEST_PG_URL, p. ej.:  TEST_PG_URL="postgresql+psycopg://postgres:clave@localhost:5432/postgres"

Crea una base plantilla con el esquema y los catálogos una sola vez, y para cada prueba
la copia (CREATE DATABASE ... TEMPLATE), así cada prueba arranca con la base limpia.
"""

import os
from pathlib import Path

import pytest
from sqlalchemy import create_engine, text
from sqlalchemy.engine import make_url

RAIZ = Path(__file__).resolve().parents[1]
PG_URL = make_url(os.environ.get("TEST_PG_URL", "postgresql+psycopg://postgres@localhost:5432/postgres"))
PLANTILLA, PRUEBA = "heroica_plantilla", "heroica_prueba"

os.environ["DATABASE_URL"] = PG_URL.set(database=PRUEBA).render_as_string(hide_password=False)
os.environ["SECRET_KEY"] = "clave-de-pruebas-que-no-se-usa-en-ningun-otro-lado"
os.environ["ENTORNO"] = "pruebas"
os.environ["STORAGE_BACKEND"] = "local"
os.environ.setdefault("STORAGE_DIR_LOCAL", str(RAIZ / ".pytest_cache" / "uploads"))
os.environ.setdefault("STORAGE_DIR_PRIVADO", str(RAIZ / ".pytest_cache" / "privados"))

# Mismo orden en que se corren en Supabase
ARCHIVOS_SQL = [
    "database/migrations/001_esquema_inicial.sql",
    "database/seeds/001_catalogos.sql",
    "database/migrations/002_acceso.sql",
    "database/migrations/003_territorio.sql",
    "database/migrations/004_beneficios_comunidad.sql",
    "database/migrations/005_centros_y_recicladores.sql",
    "database/migrations/006_tags.sql",
    "database/migrations/007_precios_y_zonas_del_centro.sql",
]

maestro = create_engine(PG_URL, isolation_level="AUTOCOMMIT")


def _ejecutar_archivos(base: str) -> None:
    motor = create_engine(PG_URL.set(database=base))
    crudo = motor.raw_connection()    # psycopg directo: sin parámetros no interpreta los % del SQL
    try:
        with crudo.cursor() as cursor:
            for archivo in ARCHIVOS_SQL:
                cursor.execute((RAIZ / archivo).read_text(encoding="utf-8"))
        crudo.commit()
    finally:
        crudo.close()
        motor.dispose()


@pytest.fixture(scope="session", autouse=True)
def plantilla():
    with maestro.connect() as c:
        c.execute(text(f"drop database if exists {PRUEBA}"))
        c.execute(text(f"drop database if exists {PLANTILLA}"))
        c.execute(text(f"create database {PLANTILLA}"))
    _ejecutar_archivos(PLANTILLA)
    yield
    from app.core.database import engine
    engine.dispose()
    with maestro.connect() as c:
        c.execute(text(f"drop database if exists {PRUEBA}"))
        c.execute(text(f"drop database if exists {PLANTILLA}"))


@pytest.fixture(autouse=True)
def base_limpia(plantilla):
    from app.core.database import engine
    engine.dispose()
    with maestro.connect() as c:
        c.execute(text(f"drop database if exists {PRUEBA}"))
        c.execute(text(f"create database {PRUEBA} template {PLANTILLA}"))
    yield


@pytest.fixture
def cliente():
    from fastapi.testclient import TestClient

    from app.main import app
    with TestClient(app) as c:
        yield c


@pytest.fixture
def db():
    from app.core.database import SessionLocal
    with SessionLocal() as sesion:
        yield sesion


def _crear_usuario(rol: str, correo: str, celular: str, documento: str, organizacion_tipo: str | None = None):
    from app.core.database import SessionLocal
    from app.core.security import hashear_password
    from app.models import Organizacion, Usuario

    with SessionLocal.begin() as s:
        org_id = None
        if organizacion_tipo:
            org = Organizacion(nombre=f"Org {organizacion_tipo}", tipo=organizacion_tipo)
            s.add(org)
            s.flush()
            org_id = org.id
        s.add(Usuario(nombre=f"Usuario {rol}", documento=documento, celular=celular, correo=correo,
                      password_hash=hashear_password("clave-segura-1"), rol=rol, organizacion_id=org_id))


def _token(cliente, usuario: str) -> dict:
    r = cliente.post("/api/v1/auth/login", json={"usuario": usuario, "password": "clave-segura-1"})
    assert r.status_code == 200, r.text
    return {"Authorization": f"Bearer {r.json()['access_token']}"}


@pytest.fixture
def admin_headers(cliente):
    _crear_usuario("admin", "admin@prueba.co", "3001112233", "11111111")
    return _token(cliente, "admin@prueba.co")


@pytest.fixture
def acopio_headers(cliente):
    _crear_usuario("acopio", "acopio@prueba.co", "3004445566", "22222222", "acopio")
    return _token(cliente, "acopio@prueba.co")


@pytest.fixture
def registro_valido(db):
    from sqlalchemy import select

    from app.models import Barrio
    barrio_id = db.scalar(select(Barrio.id).where(Barrio.nombre == "Bocagrande"))
    return {
        "nombre": "Ana María Pérez",
        "documento": "1.047.000.000",
        "celular": "300 000 0000",
        "correo": "ana@ejemplo.com",
        "barrio_id": barrio_id,
        "password": "clave-segura-1",
        "acepta_terminos": True,
    }


@pytest.fixture
def comunidad_headers(cliente, registro_valido):
    r = cliente.post("/api/v1/auth/registro", json=registro_valido)
    assert r.status_code == 201, r.text
    return {"Authorization": f"Bearer {r.json()['access_token']}"}
