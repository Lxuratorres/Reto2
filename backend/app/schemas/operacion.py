"""Entradas de la operación: acopio, empresa aliada, lotes y transformadora."""

from datetime import date
from decimal import Decimal
from typing import Annotated, Literal
from uuid import UUID

from pydantic import BaseModel, Field, StringConstraints, model_validator

from app.models.enums import Grado, Material, MotivoRechazoMaterial, TipoBeneficio

Kilos = Annotated[Decimal, Field(gt=0, le=99999, decimal_places=2)]


def _nombre(minimo: int, maximo: int):
    return Annotated[str, StringConstraints(strip_whitespace=True, min_length=minimo, max_length=maximo)]


# ---- Acopio ----------------------------------------------------------------------
class GrupoCrear(BaseModel):
    nombre: _nombre(2, 50)
    tipo: Literal["asociacion", "cuadrilla", "comunidad"]
    zona: str | None = Field(default=None, description="Nombre de la zona; vacío = sin zona fija")


class CambioGrupo(BaseModel):
    grupo_id: UUID | None = Field(default=None, description="Vacío para sacar a la persona de su grupo")


class SacoEntregar(BaseModel):
    """Pantalla Entregar saco: carnet + destino + saco. El destino es una zona o un punto limpio."""

    carnet: _nombre(3, 20)
    saco: _nombre(3, 20)
    zona_id: UUID | None = None
    publicacion_id: UUID | None = None


class LineaPeso(BaseModel):
    """Un plástico pesado en la báscula."""

    material: Material
    kg: Annotated[Decimal, Field(gt=0, le=999, decimal_places=2)]
    aceptado: bool = True
    motivo: MotivoRechazoMaterial | None = Field(default=None, description="Por qué se rechazó")


class LoteCrear(BaseModel):
    """Con pedido_id el lote queda reservado; sin él se lleva todo el inventario de ese material y grado."""

    material: Material | None = None
    grado: Grado | None = None
    pedido_id: UUID | None = None
    # Producto que se va a vender
    kg: Kilos | None = Field(default=None, description="Vacío = todo lo disponible")
    nombre: _nombre(3, 80) | None = None
    presentacion: Literal["clasificado", "compactado", "molido", "pellet", "reutilizable"] = "clasificado"
    descripcion: Annotated[str, StringConstraints(strip_whitespace=True, max_length=300)] | None = None
    precio_kg: int | None = Field(default=None, ge=0, le=1_000_000, description="Venta a empresas; vacío = a convenir")

    @model_validator(mode="after")
    def validar(self):
        if self.pedido_id is None and (self.material is None or self.grado is None):
            raise ValueError("Elige el material y el grado, o el pedido que vas a armar.")
        return self


# ---- Transformadora ----------------------------------------------------------------
class PedidoCrear(BaseModel):
    material: Material
    grado: Grado
    kg: Kilos
    fecha: date = Field(description="Para cuándo lo necesita")


class RecepcionPlanta(BaseModel):
    kg_recibidos: Kilos
    kg_aceptados: Annotated[Decimal, Field(ge=0, le=99999, decimal_places=2)]

    @model_validator(mode="after")
    def validar(self):
        if self.kg_aceptados > self.kg_recibidos:
            raise ValueError("No puedes aceptar más de lo que llegó.")
        return self


# ---- Empresa aliada ----------------------------------------------------------------
class BeneficioCrear(BaseModel):
    tipo: TipoBeneficio
    nombre: _nombre(3, 60)
    kg: Kilos = Field(description="Kilos que debe entregar una persona para ganarlo")
    cupos: int = Field(gt=0, le=9999)
    zona: str | None = Field(default=None, description="Nombre de la zona; vacío = todas")
    hasta: date


class RetoCrear(BaseModel):
    nombre: _nombre(3, 50)
    kg_objetivo: Kilos = Field(description="Meta por grupo")
    inicio: date
    fin: date
    zona: str | None = None
    abierto: bool = True
    max_grupos: int | None = Field(default=None, gt=0, le=999)
    grupos: list[str] = Field(default_factory=list, description="Grupos invitados, si no es abierto")
    por_persona: bool = True
    premio: _nombre(3, 60)
    cupos: int = Field(gt=0, le=9999)
    patrocinadores: list[str] = Field(default_factory=list)


# ---- Carey (IA) ----------------------------------------------------------------------
class CareyConsulta(BaseModel):
    consulta: Annotated[str, StringConstraints(strip_whitespace=True, max_length=400)] | None = Field(
        default=None, description="Vacío = mensaje proactivo al entrar al panel"
    )
