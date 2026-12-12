"""Alcaldía: solo lectura."""

from fastapi import APIRouter

from app.core.deps import DB, Alcaldia
from app.services import alcaldia_service

router = APIRouter(prefix="/alcaldia", tags=["Alcaldía"])


@router.get("/panel")
def panel(db: DB, _: Alcaldia) -> dict:
    """Indicadores del programa: kilos, pagos, recicladores, zonas, empresas y reportes."""
    return alcaldia_service.panel(db)
