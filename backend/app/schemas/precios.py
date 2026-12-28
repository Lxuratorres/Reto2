"""Precios por kg (pantalla Admin · Precios por kg)."""

from pydantic import BaseModel, Field

from app.models.enums import Material


class PrecioFila(BaseModel):
    material: Material
    grado_a: int = Field(ge=0, description="COP por kg, Grado A")
    grado_b: int = Field(ge=0, description="COP por kg, Grado B")


class TablaPrecios(BaseModel):
    precios: list[PrecioFila]
    bono_zona_kg: int = Field(ge=0, description="COP extra por kg en zonas nivel 4 y 5")
