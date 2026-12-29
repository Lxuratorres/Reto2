"""Usuarios, organizaciones y catálogos territoriales."""

from datetime import datetime
from decimal import Decimal
from uuid import UUID

from sqlalchemy import FetchedValue, ForeignKey, SmallInteger, func, text
from sqlalchemy.dialects.postgresql import CITEXT
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base
from app.models.enums import CategoriaEmpresa, RolUsuario, TipoOrganizacion, TipoZona, pg_enum

UUID_PK = {"primary_key": True, "server_default": text("gen_random_uuid()")}


class Barrio(Base):
    __tablename__ = "barrios"

    id: Mapped[int] = mapped_column(SmallInteger, primary_key=True)
    nombre: Mapped[str]
    latitud: Mapped[Decimal | None]
    longitud: Mapped[Decimal | None]


class Zona(Base):
    __tablename__ = "zonas"

    id: Mapped[UUID] = mapped_column(**UUID_PK)
    nombre: Mapped[str]
    tipo: Mapped[TipoZona] = mapped_column(pg_enum(TipoZona, "tipo_zona"))
    latitud: Mapped[Decimal | None]
    longitud: Mapped[Decimal | None]
    kg_linea_base: Mapped[Decimal] = mapped_column(server_default="0")
    kg_actuales: Mapped[Decimal] = mapped_column(server_default="0")
    nivel_actual: Mapped[int | None] = mapped_column(SmallInteger)
    nivel_actualizado_en: Mapped[datetime | None]
    activa: Mapped[bool] = mapped_column(server_default="true")
    creado_en: Mapped[datetime] = mapped_column(server_default=func.now())
    actualizado_en: Mapped[datetime] = mapped_column(server_default=func.now())


class ZonaNivel(Base):
    __tablename__ = "zona_niveles"

    id: Mapped[int] = mapped_column(primary_key=True)
    zona_id: Mapped[UUID] = mapped_column(ForeignKey("zonas.id"))
    nivel: Mapped[int] = mapped_column(SmallInteger)
    reporte_id: Mapped[UUID | None] = mapped_column(ForeignKey("reportes.id"))
    usuario_id: Mapped[UUID | None] = mapped_column(ForeignKey("usuarios.id"))
    creado_en: Mapped[datetime] = mapped_column(server_default=func.now())


class Organizacion(Base):
    __tablename__ = "organizaciones"

    id: Mapped[UUID] = mapped_column(**UUID_PK)
    nombre: Mapped[str]
    nit: Mapped[str | None]
    tipo: Mapped[TipoOrganizacion] = mapped_column(pg_enum(TipoOrganizacion, "tipo_organizacion"))
    categoria: Mapped[CategoriaEmpresa | None] = mapped_column(pg_enum(CategoriaEmpresa, "categoria_empresa"))
    direccion: Mapped[str | None]
    zona_id: Mapped[UUID | None] = mapped_column(ForeignKey("zonas.id"))
    activa: Mapped[bool] = mapped_column(server_default="true")
    codigo: Mapped[str | None] = mapped_column(server_default=FetchedValue())   # CAP-0001, solo centros de acopio
    estado_validacion: Mapped[str] = mapped_column(server_default="aprobado")
    motivo_validacion: Mapped[str | None]
    validado_por: Mapped[UUID | None] = mapped_column(ForeignKey("usuarios.id", use_alter=True))
    validado_en: Mapped[datetime | None]
    representante: Mapped[str | None]
    telefono: Mapped[str | None]
    correo: Mapped[str | None]
    horario: Mapped[str | None]
    latitud: Mapped[Decimal | None]
    longitud: Mapped[Decimal | None]
    materiales_recibidos: Mapped[str | None]
    creado_en: Mapped[datetime] = mapped_column(server_default=func.now())
    actualizado_en: Mapped[datetime] = mapped_column(server_default=func.now())


class OrganizacionDocumento(Base):
    __tablename__ = "organizacion_documentos"

    id: Mapped[UUID] = mapped_column(**UUID_PK)
    organizacion_id: Mapped[UUID] = mapped_column(ForeignKey("organizaciones.id"))
    tipo: Mapped[str]
    nombre_archivo: Mapped[str]
    ruta: Mapped[str]
    subido_por: Mapped[UUID | None] = mapped_column(ForeignKey("usuarios.id"))
    creado_en: Mapped[datetime] = mapped_column(server_default=func.now())


class Usuario(Base):
    __tablename__ = "usuarios"

    id: Mapped[UUID] = mapped_column(**UUID_PK)
    nombre: Mapped[str]
    documento: Mapped[str]
    celular: Mapped[str]
    correo: Mapped[str | None] = mapped_column(CITEXT)
    password_hash: Mapped[str]
    rol: Mapped[RolUsuario] = mapped_column(pg_enum(RolUsuario, "rol_usuario"), server_default="comunidad")
    barrio_id: Mapped[int | None] = mapped_column(ForeignKey("barrios.id"))
    organizacion_id: Mapped[UUID | None] = mapped_column(ForeignKey("organizaciones.id"))
    activo: Mapped[bool] = mapped_column(server_default="true")
    acepto_terminos_en: Mapped[datetime | None]
    ultimo_ingreso_en: Mapped[datetime | None]
    intentos_fallidos: Mapped[int] = mapped_column(SmallInteger, server_default="0")
    bloqueado_hasta: Mapped[datetime | None]
    debe_cambiar_password: Mapped[bool] = mapped_column(server_default="false")
    password_cambiada_en: Mapped[datetime | None]
    creado_por: Mapped[UUID | None] = mapped_column(ForeignKey("usuarios.id"))
    creado_en: Mapped[datetime] = mapped_column(server_default=func.now())
    actualizado_en: Mapped[datetime] = mapped_column(server_default=func.now())

    barrio: Mapped[Barrio | None] = relationship(lazy="joined")
    organizacion: Mapped[Organizacion | None] = relationship(lazy="joined", foreign_keys=[organizacion_id])
