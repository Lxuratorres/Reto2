"""Enumeraciones: los valores son idénticos a los tipos `create type` del SQL."""

from enum import StrEnum

from sqlalchemy import Enum as SAEnum


class RolUsuario(StrEnum):
    comunidad = "comunidad"
    admin = "admin"
    acopio = "acopio"
    empresa = "empresa"
    transformadora = "transformadora"
    alcaldia = "alcaldia"
    reciclador = "reciclador"


class TipoOrganizacion(StrEnum):
    acopio = "acopio"
    empresa_aliada = "empresa_aliada"
    transformadora = "transformadora"
    alcaldia = "alcaldia"


class CategoriaEmpresa(StrEnum):
    hotel = "hotel"
    comercio = "comercio"
    otro = "otro"


class TipoZona(StrEnum):
    playa = "playa"
    cano = "cano"
    canal = "canal"
    barrio = "barrio"
    muelle = "muelle"
    turistica = "turistica"


class FuenteReporte(StrEnum):
    comunidad = "comunidad"
    dron = "dron"


class EstadoReporte(StrEnum):
    en_revision = "en_revision"
    rechazado = "rechazado"
    en_recoleccion = "en_recoleccion"
    limpio = "limpio"


class TipoResiduo(StrEnum):
    pet = "pet"
    rigido = "rigido"
    empaques = "empaques"
    icopor = "icopor"
    redes = "redes"


class EstadoVuelo(StrEnum):
    pendiente = "pendiente"
    validada = "validada"
    rechazada = "rechazada"


class TipoGrupo(StrEnum):
    asociacion = "asociacion"
    cuadrilla = "cuadrilla"
    comunidad = "comunidad"


class TipoCodigoQR(StrEnum):
    carnet = "carnet"
    saco = "saco"


class EstadoCodigoQR(StrEnum):
    sin_asignar = "sin_asignar"
    asignado = "asignado"
    danado = "danado"


class Material(StrEnum):
    PET = "PET"
    HDPE = "HDPE"
    PP = "PP"
    Mixto = "Mixto"
    Flexible = "Flexible"


class Grado(StrEnum):
    A = "A"
    B = "B"


class OrigenMaterial(StrEnum):
    playa = "playa"
    cano_canal = "cano_canal"
    zona_turistica = "zona_turistica"
    hotel = "hotel"
    comercio = "comercio"


class MotivoRechazoMaterial(StrEnum):
    mojado = "mojado"
    con_arena = "con_arena"
    no_es_plastico = "no_es_plastico"
    otro = "otro"


class EstadoLote(StrEnum):
    recolectado = "recolectado"
    verificado = "verificado"
    publicado = "publicado"
    reservado = "reservado"
    vendido = "vendido"
    entregado = "entregado"


class EstadoPedido(StrEnum):
    enviado = "enviado"
    en_preparacion = "en_preparacion"
    reservado = "reservado"
    vendido = "vendido"
    entregado = "entregado"
    cancelado = "cancelado"


class TipoBeneficio(StrEnum):
    alimentacion = "alimentacion"
    dinero = "dinero"
    bono = "bono"
    ropa = "ropa"
    conectividad = "conectividad"
    datos_moviles = "datos_moviles"
    salud = "salud"
    otro = "otro"


class DestinatarioBeneficio(StrEnum):
    reciclador = "reciclador"
    comunidad = "comunidad"


class EstadoBeneficio(StrEnum):
    borrador = "borrador"
    activo = "activo"
    cerrado = "cerrado"


class EstadoReto(StrEnum):
    borrador = "borrador"
    publicado = "publicado"
    cerrado = "cerrado"


class EstadoPublicacion(StrEnum):
    publicado = "publicado"
    asignado = "asignado"
    recogido = "recogido"
    cancelado = "cancelado"


def pg_enum(enum_cls: type[StrEnum], nombre: str) -> SAEnum:
    """Usa el tipo que ya existe en PostgreSQL (no lo crea)."""
    return SAEnum(
        enum_cls,
        name=nombre,
        create_type=False,
        values_callable=lambda e: [m.value for m in e],
    )
