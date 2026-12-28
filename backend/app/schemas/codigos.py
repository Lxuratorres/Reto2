from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field

from app.models.enums import EstadoCodigoQR, TipoCodigoQR


class GenerarCodigos(BaseModel):
    tipo: TipoCodigoQR
    cantidad: int = Field(ge=1, le=500)


class CambioEstado(BaseModel):
    estado: EstadoCodigoQR


class CodigoSalida(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    codigo: str
    tipo: TipoCodigoQR
    estado: EstadoCodigoQR
    creado_en: datetime
