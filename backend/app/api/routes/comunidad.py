"""Comunidad · Beneficios: los reportes verificados se convierten en premios."""

from uuid import UUID

from fastapi import APIRouter, status

from app.core.deps import DB, Comunidad
from app.services import beneficios_service

router = APIRouter(prefix="/comunidad", tags=["Comunidad"])


@router.get("/beneficios")
def beneficios(db: DB, usuario: Comunidad) -> dict:
    """Reportes verificados, saldo, premios disponibles y premios ya canjeados."""
    return beneficios_service.de_comunidad(db, usuario)


@router.post("/beneficios/{beneficio_id}/canjear", status_code=status.HTTP_201_CREATED)
def canjear(beneficio_id: UUID, db: DB, usuario: Comunidad) -> dict:
    """Cambia reportes verificados por un premio. Devuelve el código para reclamarlo."""
    return beneficios_service.canjear(db, usuario, beneficio_id)
