"""Entradas de los centros de aprovechamiento y de los recicladores con cuenta."""

import re
from decimal import Decimal
from typing import Annotated, Literal
from uuid import UUID

from pydantic import BaseModel, EmailStr, Field, StringConstraints, field_validator

from app.models.enums import Grado, Material, TipoCodigoQR, TipoZona
from app.schemas.auth import RegistroComunidad, _solo_digitos
from app.services.comun import digito_nit


def _texto(minimo: int, maximo: int):
    return Annotated[str, StringConstraints(strip_whitespace=True, min_length=minimo, max_length=maximo)]


class CentroInscripcion(BaseModel):
    """Formulario "Inscribe tu centro de aprovechamiento"."""

    nombre: _texto(3, 120)
    nit: str
    direccion: _texto(5, 160)
    horario: _texto(3, 80)
    materiales: _texto(2, 160)
    representante: _texto(3, 120)
    documento: str
    celular: str
    correo: EmailStr
    password: str = Field(min_length=8, max_length=72)
    latitud: Decimal | None = Field(default=None, ge=-90, le=90)
    longitud: Decimal | None = Field(default=None, ge=-180, le=180)
    acepta_terminos: bool

    @field_validator("nit")
    @classmethod
    def validar_nit(cls, v: str) -> str:
        v = _solo_digitos(v)
        if len(v) not in (9, 10):
            raise ValueError("El NIT debe tener 9 dígitos, o 10 con el dígito de verificación.")
        if len(v) == 10 and digito_nit(v[:9]) != int(v[9]):
            raise ValueError("El dígito de verificación del NIT no coincide. Revísalo en el RUT.")
        return v[:9]

    @field_validator("documento")
    @classmethod
    def validar_documento(cls, v: str) -> str:
        v = _solo_digitos(v)
        if not 6 <= len(v) <= 10:
            raise ValueError("La cédula debe tener entre 6 y 10 dígitos.")
        return v

    @field_validator("celular")
    @classmethod
    def validar_celular(cls, v: str) -> str:
        v = _solo_digitos(v)
        if len(v) != 10:
            raise ValueError("Escribe un celular de 10 dígitos.")
        return v

    @field_validator("acepta_terminos")
    @classmethod
    def validar_terminos(cls, v: bool) -> bool:
        if not v:
            raise ValueError("Debes aceptar los términos y la política de tratamiento de datos.")
        return v


class DecisionCentro(BaseModel):
    aprobar: bool
    motivo: _texto(5, 300) | None = Field(default=None, description="Obligatorio al rechazar")


class RegistroReciclador(RegistroComunidad):
    """Registro individual. Si un centro ya lo inscribió, el carnet une la cuenta con su historial."""

    carnet: str | None = Field(default=None, max_length=20)
    acopio_id: UUID | None = Field(default=None, description="Centro al que quiere entrar; vacío = por su cuenta")


class SolicitudCentro(BaseModel):
    acopio_id: UUID


class AceptarReciclador(BaseModel):
    carnet: str | None = Field(default=None, max_length=20, description="Carnet nuevo; vacío si ya tiene uno")


class DatosReciclador(BaseModel):
    documento: str

    _documento = field_validator("documento")(CentroInscripcion.validar_documento.__func__)


class RastreoCrear(BaseModel):
    estado: Literal["recolectando", "lleno", "en_camino", "novedad"]
    zona_id: UUID | None = None
    latitud: Decimal | None = Field(default=None, ge=-90, le=90)
    longitud: Decimal | None = Field(default=None, ge=-180, le=180)
    nota: Annotated[str, StringConstraints(strip_whitespace=True, max_length=160)] | None = None


class CodigosDelCentro(BaseModel):
    tipo: TipoCodigoQR
    cantidad: int = Field(ge=1, le=100)


class EstadoCodigoCentro(BaseModel):
    estado: Literal["sin_asignar", "danado"]


class TagVincular(BaseModel):
    """Número del tag NFC/RFID. Los lectores lo escriben distinto (04:A1:B2, 04-a1-b2): se guarda sin separadores."""

    tag: str | None = Field(default=None, max_length=64, description="Vacío = quitar el tag")

    @field_validator("tag")
    @classmethod
    def limpiar(cls, v: str | None) -> str | None:
        if v is None:
            return None
        v = re.sub(r"[\s:.\-]", "", v).upper()
        if v.startswith(("IDREC", "CTGSAC")):
            raise ValueError("Ese es el código QR, no el número del tag.")
        if not re.fullmatch(r"[0-9A-Z]{4,32}", v):
            raise ValueError("Ese número de tag no es válido.")
        return v


class DestinoCrear(BaseModel):
    nombre: _texto(3, 60)
    tipo: TipoZona
    nivel: int | None = Field(default=None, ge=1, le=5)
    latitud: Decimal | None = Field(default=None, ge=-90, le=90)
    longitud: Decimal | None = Field(default=None, ge=-180, le=180)


class PrecioCentro(BaseModel):
    material: Material
    grado: Grado
    precio_kg: int = Field(gt=0, le=100_000)


class PreciosCentro(BaseModel):
    precios: list[PrecioCentro] = Field(min_length=1, max_length=20)


class ZonaDelCentro(BaseModel):
    """Solo se cambia lo que se envía. bono vacío (null) = volver a la regla general."""

    nivel: int | None = Field(default=None, ge=1, le=5)
    bono: int | None = Field(default=None, ge=0, le=100_000)
