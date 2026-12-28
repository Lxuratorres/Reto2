"""Beneficios, canjes y retos colectivos de las empresas aliadas."""

from datetime import date, datetime
from decimal import Decimal
from uuid import UUID

from sqlalchemy import ForeignKey, func
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base
from app.models.core import UUID_PK
from app.models.enums import DestinatarioBeneficio, EstadoBeneficio, EstadoReto, TipoBeneficio, pg_enum


class Beneficio(Base):
    __tablename__ = "beneficios"

    id: Mapped[UUID] = mapped_column(**UUID_PK)
    organizacion_id: Mapped[UUID | None] = mapped_column(ForeignKey("organizaciones.id"))
    destinatario: Mapped[DestinatarioBeneficio] = mapped_column(
        pg_enum(DestinatarioBeneficio, "destinatario_beneficio"), server_default="reciclador"
    )
    tipo: Mapped[TipoBeneficio] = mapped_column(pg_enum(TipoBeneficio, "tipo_beneficio"))
    nombre: Mapped[str]
    descripcion: Mapped[str | None]
    imagen_ruta: Mapped[str | None]
    kg_requeridos: Mapped[Decimal | None]
    reportes_requeridos: Mapped[int | None]
    cupos: Mapped[int]
    zona_id: Mapped[UUID | None] = mapped_column(ForeignKey("zonas.id"))
    vigente_hasta: Mapped[date]
    estado: Mapped[EstadoBeneficio] = mapped_column(
        pg_enum(EstadoBeneficio, "estado_beneficio"), server_default="borrador"
    )
    creado_por: Mapped[UUID | None] = mapped_column(ForeignKey("usuarios.id"))
    creado_en: Mapped[datetime] = mapped_column(server_default=func.now())


class BeneficioEntrega(Base):
    __tablename__ = "beneficio_entregas"

    id: Mapped[UUID] = mapped_column(**UUID_PK)
    beneficio_id: Mapped[UUID] = mapped_column(ForeignKey("beneficios.id"))
    reciclador_id: Mapped[UUID | None] = mapped_column(ForeignKey("recicladores.id"))
    usuario_id: Mapped[UUID | None] = mapped_column(ForeignKey("usuarios.id"))
    kg_consumidos: Mapped[Decimal] = mapped_column(server_default="0")
    entregado_por: Mapped[UUID | None] = mapped_column(ForeignKey("usuarios.id"))
    creado_en: Mapped[datetime] = mapped_column(server_default=func.now())


class Reto(Base):
    __tablename__ = "retos"

    id: Mapped[UUID] = mapped_column(**UUID_PK)
    organizacion_id: Mapped[UUID] = mapped_column(ForeignKey("organizaciones.id"))
    nombre: Mapped[str]
    kg_objetivo: Mapped[Decimal]
    fecha_inicio: Mapped[date]
    fecha_limite: Mapped[date]
    zona_id: Mapped[UUID | None] = mapped_column(ForeignKey("zonas.id"))
    abierto_a_todos: Mapped[bool] = mapped_column(server_default="true")
    max_grupos: Mapped[int | None]
    premio_por_persona: Mapped[bool] = mapped_column(server_default="true")
    premio_descripcion: Mapped[str]
    cupos: Mapped[int | None]
    estado: Mapped[EstadoReto] = mapped_column(pg_enum(EstadoReto, "estado_reto"), server_default="publicado")
    creado_por: Mapped[UUID | None] = mapped_column(ForeignKey("usuarios.id"))
    creado_en: Mapped[datetime] = mapped_column(server_default=func.now())


class RetoPatrocinador(Base):
    __tablename__ = "reto_patrocinadores"

    reto_id: Mapped[UUID] = mapped_column(ForeignKey("retos.id"), primary_key=True)
    organizacion_id: Mapped[UUID] = mapped_column(ForeignKey("organizaciones.id"), primary_key=True)


class RetoGrupo(Base):
    __tablename__ = "reto_grupos"

    reto_id: Mapped[UUID] = mapped_column(ForeignKey("retos.id"), primary_key=True)
    grupo_id: Mapped[UUID] = mapped_column(ForeignKey("grupos.id"), primary_key=True)
    invitado: Mapped[bool] = mapped_column(server_default="false")
    inscrito_en: Mapped[datetime | None]
    cumplido_en: Mapped[datetime | None]
