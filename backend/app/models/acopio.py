"""Operación del acopio: códigos QR, recicladores, grupos, sacos, entregas y precios."""

from datetime import datetime
from decimal import Decimal
from uuid import UUID

from sqlalchemy import ARRAY, Computed, FetchedValue, ForeignKey, func
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base
from app.models.core import UUID_PK
from app.models.enums import (
    EstadoCodigoQR,
    EstadoPublicacion,
    Grado,
    Material,
    MotivoRechazoMaterial,
    OrigenMaterial,
    TipoCodigoQR,
    TipoGrupo,
    pg_enum,
)


class CodigoQR(Base):
    __tablename__ = "codigos_qr"

    id: Mapped[UUID] = mapped_column(**UUID_PK)
    codigo: Mapped[str]
    tipo: Mapped[TipoCodigoQR] = mapped_column(pg_enum(TipoCodigoQR, "tipo_codigo_qr"))
    estado: Mapped[EstadoCodigoQR] = mapped_column(
        pg_enum(EstadoCodigoQR, "estado_codigo_qr"), server_default="sin_asignar"
    )
    tag_uid: Mapped[str | None]   # número del tag NFC/RFID, si tiene
    acopio_id: Mapped[UUID | None] = mapped_column(ForeignKey("organizaciones.id"))
    creado_por: Mapped[UUID | None] = mapped_column(ForeignKey("usuarios.id"))
    creado_en: Mapped[datetime] = mapped_column(server_default=func.now())


class Grupo(Base):
    __tablename__ = "grupos"

    id: Mapped[UUID] = mapped_column(**UUID_PK)
    nombre: Mapped[str]
    tipo: Mapped[TipoGrupo] = mapped_column(pg_enum(TipoGrupo, "tipo_grupo"))
    zona_id: Mapped[UUID | None] = mapped_column(ForeignKey("zonas.id"))
    acopio_id: Mapped[UUID | None] = mapped_column(ForeignKey("organizaciones.id"))
    creado_en: Mapped[datetime] = mapped_column(server_default=func.now())


class Reciclador(Base):
    __tablename__ = "recicladores"

    id: Mapped[UUID] = mapped_column(**UUID_PK)
    nombre: Mapped[str]
    apodo: Mapped[str | None]
    documento: Mapped[str | None]
    telefono_familiar: Mapped[str | None]
    foto_ruta: Mapped[str | None]
    carnet_id: Mapped[UUID | None] = mapped_column(ForeignKey("codigos_qr.id"))
    grupo_id: Mapped[UUID | None] = mapped_column(ForeignKey("grupos.id"))
    acopio_id: Mapped[UUID | None] = mapped_column(ForeignKey("organizaciones.id"))
    zona_habitual_id: Mapped[UUID | None] = mapped_column(ForeignKey("zonas.id"))
    activo: Mapped[bool] = mapped_column(server_default="true")
    usuario_id: Mapped[UUID | None] = mapped_column(ForeignKey("usuarios.id"))   # si creó su propia cuenta
    acopio_solicitado_id: Mapped[UUID | None] = mapped_column(ForeignKey("organizaciones.id"))
    solicitado_en: Mapped[datetime | None]
    registrado_por: Mapped[UUID | None] = mapped_column(ForeignKey("usuarios.id"))
    creado_en: Mapped[datetime] = mapped_column(server_default=func.now())
    actualizado_en: Mapped[datetime] = mapped_column(server_default=func.now())

    carnet: Mapped[CodigoQR | None] = relationship(lazy="joined")
    grupo: Mapped[Grupo | None] = relationship(lazy="joined")


class PublicacionMaterial(Base):
    __tablename__ = "publicaciones_material"

    id: Mapped[UUID] = mapped_column(**UUID_PK)
    organizacion_id: Mapped[UUID] = mapped_column(ForeignKey("organizaciones.id"))
    materiales: Mapped[list[Material]] = mapped_column(ARRAY(pg_enum(Material, "material_plastico")))
    kg_aproximados: Mapped[Decimal | None]
    bolsas: Mapped[int | None]
    direccion: Mapped[str]
    horario: Mapped[str]
    foto_ruta: Mapped[str | None]
    estado: Mapped[EstadoPublicacion] = mapped_column(
        pg_enum(EstadoPublicacion, "estado_publicacion"), server_default="publicado"
    )
    kg_verificados: Mapped[Decimal | None]
    publicado_por: Mapped[UUID | None] = mapped_column(ForeignKey("usuarios.id"))
    creado_en: Mapped[datetime] = mapped_column(server_default=func.now())
    actualizado_en: Mapped[datetime] = mapped_column(server_default=func.now())


class SalidaSaco(Base):
    __tablename__ = "salidas_saco"

    id: Mapped[UUID] = mapped_column(**UUID_PK)
    saco_id: Mapped[UUID] = mapped_column(ForeignKey("codigos_qr.id"))
    reciclador_id: Mapped[UUID] = mapped_column(ForeignKey("recicladores.id"))
    acopio_id: Mapped[UUID] = mapped_column(ForeignKey("organizaciones.id"))
    zona_destino_id: Mapped[UUID | None] = mapped_column(ForeignKey("zonas.id"))
    publicacion_id: Mapped[UUID | None] = mapped_column(ForeignKey("publicaciones_material.id"))
    operador_id: Mapped[UUID | None] = mapped_column(ForeignKey("usuarios.id"))
    entregado_en: Mapped[datetime] = mapped_column(server_default=func.now())
    devuelto_en: Mapped[datetime | None]


class SacoRastreo(Base):
    """Por dónde va un saco mientras está afuera."""

    __tablename__ = "saco_rastreos"

    id: Mapped[int] = mapped_column(primary_key=True)
    salida_id: Mapped[UUID] = mapped_column(ForeignKey("salidas_saco.id"))
    estado: Mapped[str]
    zona_id: Mapped[UUID | None] = mapped_column(ForeignKey("zonas.id"))
    latitud: Mapped[Decimal | None]
    longitud: Mapped[Decimal | None]
    nota: Mapped[str | None]
    registrado_por: Mapped[UUID | None] = mapped_column(ForeignKey("usuarios.id"))
    creado_en: Mapped[datetime] = mapped_column(server_default=func.now())


class PrecioMaterial(Base):
    __tablename__ = "precios_material"

    material: Mapped[Material] = mapped_column(pg_enum(Material, "material_plastico"), primary_key=True)
    grado: Mapped[Grado] = mapped_column(pg_enum(Grado, "grado_material"), primary_key=True)
    precio_kg: Mapped[int]
    actualizado_por: Mapped[UUID | None] = mapped_column(ForeignKey("usuarios.id"))
    actualizado_en: Mapped[datetime] = mapped_column(server_default=func.now())


class AcopioPrecio(Base):
    """Precio propio de un centro. Si no hay, vale el general (PrecioMaterial)."""

    __tablename__ = "acopio_precios"

    acopio_id: Mapped[UUID] = mapped_column(ForeignKey("organizaciones.id"), primary_key=True)
    material: Mapped[Material] = mapped_column(pg_enum(Material, "material_plastico"), primary_key=True)
    grado: Mapped[Grado] = mapped_column(pg_enum(Grado, "grado_material"), primary_key=True)
    precio_kg: Mapped[int]
    actualizado_por: Mapped[UUID | None] = mapped_column(ForeignKey("usuarios.id"))
    actualizado_en: Mapped[datetime] = mapped_column(server_default=func.now())


class AcopioBono(Base):
    """Bono propio de un centro para una zona. Si no hay, vale la regla general por nivel."""

    __tablename__ = "acopio_bonos"

    acopio_id: Mapped[UUID] = mapped_column(ForeignKey("organizaciones.id"), primary_key=True)
    zona_id: Mapped[UUID] = mapped_column(ForeignKey("zonas.id"), primary_key=True)
    bono_kg: Mapped[int]
    actualizado_por: Mapped[UUID | None] = mapped_column(ForeignKey("usuarios.id"))
    actualizado_en: Mapped[datetime] = mapped_column(server_default=func.now())


class Parametro(Base):
    __tablename__ = "parametros"

    clave: Mapped[str] = mapped_column(primary_key=True)
    valor: Mapped[Decimal]
    descripcion: Mapped[str | None]
    actualizado_por: Mapped[UUID | None] = mapped_column(ForeignKey("usuarios.id"))
    actualizado_en: Mapped[datetime] = mapped_column(server_default=func.now())


class Entrega(Base):
    __tablename__ = "entregas"

    id: Mapped[UUID] = mapped_column(**UUID_PK)
    codigo: Mapped[str] = mapped_column(server_default=FetchedValue())
    salida_saco_id: Mapped[UUID | None] = mapped_column(ForeignKey("salidas_saco.id"))
    reciclador_id: Mapped[UUID] = mapped_column(ForeignKey("recicladores.id"))
    acopio_id: Mapped[UUID] = mapped_column(ForeignKey("organizaciones.id"))
    operador_id: Mapped[UUID | None] = mapped_column(ForeignKey("usuarios.id"))
    origen: Mapped[OrigenMaterial] = mapped_column(pg_enum(OrigenMaterial, "origen_material"))
    grado: Mapped[Grado] = mapped_column(pg_enum(Grado, "grado_material"))
    zona_id: Mapped[UUID | None] = mapped_column(ForeignKey("zonas.id"))
    publicacion_id: Mapped[UUID | None] = mapped_column(ForeignKey("publicaciones_material.id"))
    grupo_id: Mapped[UUID | None] = mapped_column(ForeignKey("grupos.id"))
    foto_bascula_ruta: Mapped[str | None]
    bono_zona: Mapped[int] = mapped_column(server_default="0")
    bono_reto: Mapped[int] = mapped_column(server_default="0")
    total_pagado: Mapped[int] = mapped_column(server_default="0")
    pagado_en: Mapped[datetime | None]
    creado_en: Mapped[datetime] = mapped_column(server_default=func.now())

    lineas: Mapped[list["EntregaLinea"]] = relationship(lazy="selectin", cascade="all, delete-orphan")


class EntregaLinea(Base):
    __tablename__ = "entrega_lineas"

    id: Mapped[UUID] = mapped_column(**UUID_PK)
    entrega_id: Mapped[UUID] = mapped_column(ForeignKey("entregas.id"))
    material: Mapped[Material] = mapped_column(pg_enum(Material, "material_plastico"))
    kg: Mapped[Decimal]
    aceptado: Mapped[bool] = mapped_column(server_default="true")
    motivo_rechazo: Mapped[MotivoRechazoMaterial | None] = mapped_column(
        pg_enum(MotivoRechazoMaterial, "motivo_rechazo_material")
    )
    precio_kg: Mapped[int] = mapped_column(server_default="0")
    subtotal: Mapped[int] = mapped_column(Computed("0"))  # columna generada en PostgreSQL
