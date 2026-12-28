"""Reportes de basura (comunidad y dron)."""

from datetime import datetime
from decimal import Decimal
from uuid import UUID

from sqlalchemy import FetchedValue, ForeignKey, SmallInteger, func
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base
from app.models.core import UUID_PK, Barrio, Zona
from app.models.enums import EstadoReporte, EstadoVuelo, FuenteReporte, TipoResiduo, pg_enum


class VueloDron(Base):
    __tablename__ = "vuelos_dron"

    id: Mapped[UUID] = mapped_column(**UUID_PK)
    codigo: Mapped[str] = mapped_column(server_default=FetchedValue())
    zona_id: Mapped[UUID] = mapped_column(ForeignKey("zonas.id"))
    nivel: Mapped[int | None] = mapped_column(SmallInteger)
    estado: Mapped[EstadoVuelo] = mapped_column(pg_enum(EstadoVuelo, "estado_vuelo"), server_default="pendiente")
    subido_por: Mapped[UUID | None] = mapped_column(ForeignKey("usuarios.id"))
    creado_en: Mapped[datetime] = mapped_column(server_default=func.now())

    zona: Mapped[Zona] = relationship(lazy="joined")


class Reporte(Base):
    __tablename__ = "reportes"

    id: Mapped[UUID] = mapped_column(**UUID_PK)
    codigo: Mapped[str] = mapped_column(server_default=FetchedValue())
    zona_id: Mapped[UUID | None] = mapped_column(ForeignKey("zonas.id"))
    barrio_id: Mapped[int | None] = mapped_column(ForeignKey("barrios.id"))
    usuario_id: Mapped[UUID | None] = mapped_column(ForeignKey("usuarios.id"))
    vuelo_id: Mapped[UUID | None] = mapped_column(ForeignKey("vuelos_dron.id"))
    fuente: Mapped[FuenteReporte] = mapped_column(pg_enum(FuenteReporte, "fuente_reporte"))
    nivel: Mapped[int] = mapped_column(SmallInteger)
    latitud: Mapped[Decimal | None]
    longitud: Mapped[Decimal | None]
    referencia: Mapped[str | None]
    estado: Mapped[EstadoReporte] = mapped_column(
        pg_enum(EstadoReporte, "estado_reporte"), server_default="en_revision"
    )
    motivo_rechazo: Mapped[str | None]
    revisado_por: Mapped[UUID | None] = mapped_column(ForeignKey("usuarios.id"))
    revisado_en: Mapped[datetime | None]
    creado_en: Mapped[datetime] = mapped_column(server_default=func.now())
    actualizado_en: Mapped[datetime] = mapped_column(server_default=func.now())

    zona: Mapped[Zona | None] = relationship(lazy="joined")
    barrio: Mapped[Barrio | None] = relationship(lazy="joined")
    vuelo: Mapped[VueloDron | None] = relationship(lazy="joined")
    fotos: Mapped[list["ReporteFoto"]] = relationship(lazy="selectin", cascade="all, delete-orphan")
    residuos: Mapped[list["ReporteResiduo"]] = relationship(lazy="selectin", cascade="all, delete-orphan")


class ReporteFoto(Base):
    __tablename__ = "reporte_fotos"

    id: Mapped[UUID] = mapped_column(**UUID_PK)
    reporte_id: Mapped[UUID] = mapped_column(ForeignKey("reportes.id"))
    ruta: Mapped[str]
    creado_en: Mapped[datetime] = mapped_column(server_default=func.now())


class ReporteResiduo(Base):
    __tablename__ = "reporte_residuos"

    reporte_id: Mapped[UUID] = mapped_column(ForeignKey("reportes.id"), primary_key=True)
    residuo: Mapped[TipoResiduo] = mapped_column(pg_enum(TipoResiduo, "tipo_residuo"), primary_key=True)
