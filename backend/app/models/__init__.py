"""Importa todos los modelos para que SQLAlchemy resuelva las relaciones entre tablas."""

from app.models.acopio import (
    CodigoQR,
    Entrega,
    EntregaLinea,
    Grupo,
    Parametro,
    PrecioMaterial,
    PublicacionMaterial,
    Reciclador,
    SalidaSaco,
)
from app.models.beneficios import Beneficio, BeneficioEntrega, Reto, RetoGrupo, RetoPatrocinador
from app.models.core import Barrio, Organizacion, Usuario, Zona, ZonaNivel
from app.models.marketplace import Lote, LoteEvento, LoteLinea, Pedido
from app.models.reportes import Reporte, ReporteFoto, ReporteResiduo, VueloDron

__all__ = [
    "Barrio", "Beneficio", "BeneficioEntrega", "CodigoQR", "Entrega", "EntregaLinea", "Grupo",
    "Lote", "LoteEvento", "LoteLinea", "Organizacion", "Parametro", "Pedido", "PrecioMaterial",
    "PublicacionMaterial", "Reciclador", "Reporte", "ReporteFoto", "ReporteResiduo", "Reto",
    "RetoGrupo", "RetoPatrocinador", "SalidaSaco", "Usuario", "VueloDron", "Zona", "ZonaNivel",
]
