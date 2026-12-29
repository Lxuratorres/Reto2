"""Importa todos los modelos para que SQLAlchemy resuelva las relaciones entre tablas."""

from app.models.acopio import (
    AcopioBono,
    AcopioPrecio,
    CodigoQR,
    Entrega,
    EntregaLinea,
    Grupo,
    Parametro,
    PrecioMaterial,
    PublicacionMaterial,
    Reciclador,
    SacoRastreo,
    SalidaSaco,
)
from app.models.beneficios import Beneficio, BeneficioEntrega, Reto, RetoGrupo, RetoPatrocinador
from app.models.core import Barrio, Organizacion, OrganizacionDocumento, Usuario, Zona, ZonaNivel
from app.models.marketplace import Lote, LoteCertificado, LoteEvento, LoteLinea, Pedido
from app.models.reportes import Reporte, ReporteFoto, ReporteResiduo, VueloDron

__all__ = [
    "AcopioBono", "AcopioPrecio", "Barrio", "Beneficio", "BeneficioEntrega", "CodigoQR", "Entrega", "EntregaLinea", "Grupo",
    "Lote", "LoteCertificado", "LoteEvento", "LoteLinea", "Organizacion", "OrganizacionDocumento", "Parametro", "Pedido", "PrecioMaterial",
    "PublicacionMaterial", "Reciclador", "Reporte", "ReporteFoto", "ReporteResiduo", "Reto",
    "RetoGrupo", "RetoPatrocinador", "SacoRastreo", "SalidaSaco", "Usuario", "VueloDron", "Zona", "ZonaNivel",
]
