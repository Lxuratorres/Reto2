"""Conexión a PostgreSQL con SQLAlchemy 2.0.

El esquema se crea con los archivos SQL de database/migrations (no con create_all),
así Supabase y el código siempre usan la misma definición.
"""

from collections.abc import Iterator

from sqlalchemy import create_engine
from sqlalchemy.orm import DeclarativeBase, Session, sessionmaker

from app.core.config import get_settings


class Base(DeclarativeBase):
    pass


# Pensado para el pooler de Supabase: pocas conexiones reutilizadas y tiempos máximos cortos,
# así una conexión caída da error en segundos en vez de dejar la página cargando minutos.
engine = create_engine(
    get_settings().database_url,
    pool_size=5,
    max_overflow=5,
    pool_timeout=15,        # segundos esperando una conexión libre
    pool_recycle=300,       # renueva conexiones de más de 5 min (el pooler cierra las inactivas)
    pool_pre_ping=True,
    connect_args={"connect_timeout": 10},
)
SessionLocal = sessionmaker(bind=engine, autoflush=False, expire_on_commit=False)


def get_db() -> Iterator[Session]:
    """Una sesión por petición. Si el endpoint falla, se deshace todo lo escrito."""
    db = SessionLocal()
    try:
        yield db
        db.commit()
    except Exception:
        db.rollback()
        raise
    finally:
        db.close()
