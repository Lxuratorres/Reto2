"""Reportes de la comunidad (pantalla Reportar y Mis reportes)."""

from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, File, Form, UploadFile, status

from app.core.deps import DB, Comunidad
from app.models.enums import TipoResiduo
from app.schemas.reportes import MisReportes, ReporteSalida
from app.services import reportes_service
from app.services.storage import guardar_foto

router = APIRouter(prefix="/reportes", tags=["Reportes (comunidad)"])


@router.post("", response_model=ReporteSalida, status_code=status.HTTP_201_CREATED)
async def crear(
    db: DB,
    usuario: Comunidad,
    foto: Annotated[UploadFile, File(description="Foto de la acumulación")],
    nivel: Annotated[int, Form(ge=1, le=5)],
    latitud: Annotated[float | None, Form(ge=-90, le=90)] = None,
    longitud: Annotated[float | None, Form(ge=-180, le=180)] = None,
    zona_id: Annotated[UUID | None, Form()] = None,
    barrio_id: Annotated[int | None, Form()] = None,
    lugar: Annotated[str | None, Form(max_length=120, description="Nombre de la zona o barrio elegido")] = None,
    referencia: Annotated[str | None, Form(max_length=120)] = None,
    residuos: Annotated[list[TipoResiduo] | None, Form()] = None,
):
    """Se envía como multipart/form-data (FormData en el front) porque lleva la foto.

    El lugar se toma, en este orden, de: `lugar` (nombre elegido en la lista), `zona_id`,
    o el GPS (la zona más cercana a menos de 3 km).
    """
    ruta = await guardar_foto(foto, "reportes")
    reporte = reportes_service.crear_reporte_comunidad(
        db, usuario, nivel=nivel, ruta_foto=ruta, latitud=latitud, longitud=longitud,
        zona_id=zona_id, barrio_id=barrio_id, residuos=residuos or [], lugar=lugar, referencia=referencia,
    )
    return reportes_service.a_salida(reporte)


@router.get("/mios", response_model=MisReportes)
def mios(db: DB, usuario: Comunidad):
    """Historial del usuario y avance hacia el siguiente beneficio."""
    return reportes_service.mis_reportes(db, usuario)
