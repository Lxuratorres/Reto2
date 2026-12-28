"""Mi zona (comunidad)."""

from typing import Annotated

from fastapi import APIRouter, Query

from app.core.deps import DB, Comunidad
from app.services import lugares_service

router = APIRouter(prefix="/lugares", tags=["Mi zona"])


@router.get("/mi-zona")
def mi_zona(
    db: DB,
    usuario: Comunidad,
    lat: Annotated[float | None, Query(ge=-90, le=90)] = None,
    lng: Annotated[float | None, Query(ge=-180, le=180)] = None,
    lugar: Annotated[str | None, Query(max_length=120)] = None,
) -> dict:
    """Resumen de los últimos 30 días del lugar de la persona.

    Orden: `lugar` (elegido en la lista) → GPS (`lat`, `lng`, a menos de 3 km) → barrio de registro.
    """
    return lugares_service.resumen(db, usuario, lat=lat, lng=lng, lugar=lugar)
