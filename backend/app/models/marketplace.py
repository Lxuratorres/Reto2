"""Lotes, pedidos y trazabilidad del material."""

from datetime import date, datetime
from decimal import Decimal
from uuid import UUID

from sqlalchemy import Computed, FetchedValue, ForeignKey, func
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base
from app.models.core import UUID_PK
from app.models.enums import EstadoLote, EstadoPedido, Grado, Material, pg_enum


class Pedido(Base):
    __tablename__ = "pedidos"

    id: Mapped[UUID] = mapped_column(**UUID_PK)
    codigo: Mapped[str] = mapped_column(server_default=FetchedValue())
    transformadora_id: Mapped[UUID] = mapped_column(ForeignKey("organizaciones.id"))
    acopio_id: Mapped[UUID | None] = mapped_column(ForeignKey("organizaciones.id"))
    material: Mapped[Material] = mapped_column(pg_enum(Material, "material_plastico"))
    grado: Mapped[Grado] = mapped_column(pg_enum(Grado, "grado_material"))
    kg: Mapped[Decimal]
    fecha_deseada: Mapped[date]
    estado: Mapped[EstadoPedido] = mapped_column(pg_enum(EstadoPedido, "estado_pedido"), server_default="enviado")
    kg_recibidos: Mapped[Decimal | None]
    kg_aceptados_planta: Mapped[Decimal | None]
    recibido_en: Mapped[datetime | None]
    creado_por: Mapped[UUID | None] = mapped_column(ForeignKey("usuarios.id"))
    creado_en: Mapped[datetime] = mapped_column(server_default=func.now())
    actualizado_en: Mapped[datetime] = mapped_column(server_default=func.now())


class Lote(Base):
    __tablename__ = "lotes"

    id: Mapped[UUID] = mapped_column(**UUID_PK)
    codigo: Mapped[str] = mapped_column(server_default=FetchedValue())
    acopio_id: Mapped[UUID] = mapped_column(ForeignKey("organizaciones.id"))
    material: Mapped[Material] = mapped_column(pg_enum(Material, "material_plastico"))
    grado: Mapped[Grado] = mapped_column(pg_enum(Grado, "grado_material"))
    kg: Mapped[Decimal]
    estado: Mapped[EstadoLote] = mapped_column(pg_enum(EstadoLote, "estado_lote"), server_default="verificado")
    destino_recomendado: Mapped[str] = mapped_column(Computed("''"))
    nombre: Mapped[str | None]
    presentacion: Mapped[str] = mapped_column(server_default="clasificado")
    descripcion: Mapped[str | None]
    foto_ruta: Mapped[str | None]
    precio_kg: Mapped[int | None]
    pedido_id: Mapped[UUID | None] = mapped_column(ForeignKey("pedidos.id"))
    creado_por: Mapped[UUID | None] = mapped_column(ForeignKey("usuarios.id"))
    creado_en: Mapped[datetime] = mapped_column(server_default=func.now())
    actualizado_en: Mapped[datetime] = mapped_column(server_default=func.now())

    eventos: Mapped[list["LoteEvento"]] = relationship(lazy="selectin", order_by="LoteEvento.creado_en")
    certificado: Mapped["LoteCertificado | None"] = relationship(lazy="selectin")


class LoteCertificado(Base):
    __tablename__ = "lote_certificados"

    lote_id: Mapped[UUID] = mapped_column(ForeignKey("lotes.id"), primary_key=True)
    numero: Mapped[str]
    emisor: Mapped[str]
    fecha_emision: Mapped[date]
    nombre_archivo: Mapped[str]
    ruta: Mapped[str]
    huella_sha256: Mapped[str]
    subido_por: Mapped[UUID | None] = mapped_column(ForeignKey("usuarios.id"))
    creado_en: Mapped[datetime] = mapped_column(server_default=func.now())


class LoteLinea(Base):
    __tablename__ = "lote_lineas"

    lote_id: Mapped[UUID] = mapped_column(ForeignKey("lotes.id"), primary_key=True)
    entrega_linea_id: Mapped[UUID] = mapped_column(ForeignKey("entrega_lineas.id"), primary_key=True)
    kg: Mapped[Decimal]


class LoteEvento(Base):
    __tablename__ = "lote_eventos"

    id: Mapped[int] = mapped_column(primary_key=True)
    lote_id: Mapped[UUID] = mapped_column(ForeignKey("lotes.id"))
    estado: Mapped[EstadoLote] = mapped_column(pg_enum(EstadoLote, "estado_lote"))
    lugar: Mapped[str | None]
    actor: Mapped[str | None]
    usuario_id: Mapped[UUID | None] = mapped_column(ForeignKey("usuarios.id"))
    creado_en: Mapped[datetime] = mapped_column(server_default=func.now())
