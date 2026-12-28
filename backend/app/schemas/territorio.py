"""Barrios, zonas y organizaciones."""

from datetime import datetime
from decimal import Decimal
from typing import Annotated
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, StringConstraints, model_validator

from app.models.enums import CategoriaEmpresa, TipoOrganizacion, TipoZona


class BarrioSalida(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    nombre: str


class ZonaSalida(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: UUID
    nombre: str
    tipo: TipoZona
    latitud: Decimal | None
    longitud: Decimal | None
    nivel_actual: int | None
    kg_linea_base: Decimal
    kg_actuales: Decimal
    reduccion_pct: int | None = None
    reportes_7_dias: int = 0
    nivel_actualizado_en: datetime | None


class ZonaCrear(BaseModel):
    """Formulario "Agregar zona" del admin."""

    nombre: Annotated[str, StringConstraints(strip_whitespace=True, min_length=3, max_length=120)]
    tipo: TipoZona
    kg_linea_base: Decimal = Field(ge=0)
    latitud: Decimal | None = Field(default=None, ge=-90, le=90)
    longitud: Decimal | None = Field(default=None, ge=-180, le=180)


class ZonaActualizar(BaseModel):
    nombre: str | None = None
    tipo: TipoZona | None = None
    kg_linea_base: Decimal | None = Field(default=None, ge=0)
    kg_actuales: Decimal | None = Field(default=None, ge=0)
    latitud: Decimal | None = None
    longitud: Decimal | None = None
    activa: bool | None = None


class OrganizacionCrear(BaseModel):
    nombre: Annotated[str, StringConstraints(strip_whitespace=True, min_length=2)]
    nit: str | None = None
    tipo: TipoOrganizacion
    categoria: CategoriaEmpresa | None = None
    direccion: str | None = None
    zona_id: UUID | None = None

    @model_validator(mode="after")
    def validar_categoria(self):
        if self.categoria is not None and self.tipo != TipoOrganizacion.empresa_aliada:
            raise ValueError("La categoría (hotel/comercio) solo aplica a empresas aliadas.")
        return self


class OrganizacionActualizar(BaseModel):
    nombre: str | None = None
    nit: str | None = None
    categoria: CategoriaEmpresa | None = None
    direccion: str | None = None
    zona_id: UUID | None = None
    activa: bool | None = None


class OrganizacionSalida(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: UUID
    nombre: str
    nit: str | None
    tipo: TipoOrganizacion
    categoria: CategoriaEmpresa | None
    direccion: str | None
    zona_id: UUID | None
    activa: bool
