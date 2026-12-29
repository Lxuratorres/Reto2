"""Panel de la persona recicladora con cuenta propia."""

from fastapi import APIRouter, status

from app.core.deps import DB, RecicladorCuenta
from app.schemas.centros import RastreoCrear, SolicitudCentro
from app.services import recicladores_service

router = APIRouter(prefix="/reciclador", tags=["Reciclador"])


@router.get("/panel")
def panel(db: DB, usuario: RecicladorCuenta) -> dict:
    """Lo que ha ganado, lo que ha reciclado, su huella evitada, su saco y su centro."""
    return recicladores_service.panel(db, usuario)


@router.post("/solicitud", status_code=status.HTTP_201_CREATED)
def solicitar(datos: SolicitudCentro, db: DB, usuario: RecicladorCuenta) -> dict:
    return recicladores_service.solicitar(db, usuario, datos.acopio_id)


@router.delete("/solicitud")
def cancelar(db: DB, usuario: RecicladorCuenta) -> dict:
    return recicladores_service.cancelar_solicitud(db, usuario)


@router.post("/saco/rastreo", status_code=status.HTTP_201_CREATED)
def rastrear(datos: RastreoCrear, db: DB, usuario: RecicladorCuenta) -> dict:
    """Marca por dónde va con el saco (con GPS si el celular lo permite)."""
    return recicladores_service.rastrear(db, usuario, datos)
