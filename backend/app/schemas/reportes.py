"""Reportes de basura."""

from datetime import datetime
from decimal import Decimal
from typing import Annotated
from uuid import UUID

from pydantic import BaseModel, StringConstraints

from app.models.enums import EstadoReporte, FuenteReporte, TipoResiduo


class ReporteSalida(BaseModel):
    id: UUID
    codigo: str
    fuente: FuenteReporte
    nivel: int
    estado: EstadoReporte
    zona_id: UUID | None
    zona: str | None
    barrio: str | None
    latitud: Decimal | None
    longitud: Decimal | None
    referencia: str | None
    residuos: list[TipoResiduo]
    fotos: list[str]
    vuelo: str | None
    motivo_rechazo: str | None
    creado_en: datetime


class ResumenReportes(BaseModel):
    """Tarjetas de "Mis reportes" y avance hacia el siguiente beneficio."""

    enviados: int
    verificados: int
    limpios: int
    ultimos_30_dias: int
    porcentaje_verificados: int
    meta_beneficio: int
    faltan_para_beneficio: int


class MisReportes(BaseModel):
    resumen: ResumenReportes
    reportes: list[ReporteSalida]


class VueloSalida(BaseModel):
    id: UUID
    codigo: str
    zona_id: UUID
    zona: str
    nivel: int | None
    estado: str
    fotos: int
    creado_en: datetime


class Rechazo(BaseModel):
    motivo: Annotated[str, StringConstraints(strip_whitespace=True, min_length=3, max_length=200)]
