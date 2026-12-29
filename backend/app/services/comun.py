"""Utilidades que comparten los servicios de operación (acopio, empresa, lotes, alcaldía)."""

from datetime import UTC, date, datetime, timedelta, timezone
from decimal import Decimal

from fastapi import HTTPException, status

# Colombia no cambia la hora en el año: UTC-5 fijo (así no hace falta tzdata en Windows)
BOGOTA = timezone(timedelta(hours=-5))

ORIGEN_ETIQUETA = {
    "playa": "Playa", "cano_canal": "Caño o canal", "zona_turistica": "Zona turística",
    "hotel": "Hotel", "comercio": "Comercio",
}
# Origen del material según el tipo de zona a la que salió el saco
ORIGEN_DE_ZONA = {
    "playa": "playa", "cano": "cano_canal", "canal": "cano_canal",
    "barrio": "zona_turistica", "muelle": "zona_turistica", "turistica": "zona_turistica",
}


def ahora() -> datetime:
    return datetime.now(UTC)


def hoy() -> date:
    """Fecha de hoy en Cartagena."""
    return datetime.now(BOGOTA).date()


def inicio_del_dia(dia: date | None = None) -> datetime:
    """Medianoche de Cartagena, lista para comparar con columnas timestamptz."""
    dia = dia or hoy()
    return datetime(dia.year, dia.month, dia.day, tzinfo=BOGOTA)


def dia_local(momento: datetime) -> date:
    return momento.astimezone(BOGOTA).date()


def num(valor) -> float | int:
    """Decimal -> número para JSON (sin ceros de más: 12.0 -> 12)."""
    if valor is None:
        return 0
    f = round(float(valor), 2) if isinstance(valor, Decimal | float) else valor
    return int(f) if isinstance(f, float) and f.is_integer() else f


def error(codigo: int, mensaje: str) -> HTTPException:
    return HTTPException(codigo, mensaje)


def conflicto(mensaje: str) -> HTTPException:
    return HTTPException(status.HTTP_409_CONFLICT, mensaje)


def no_existe(mensaje: str) -> HTTPException:
    return HTTPException(status.HTTP_404_NOT_FOUND, mensaje)


def invalido(mensaje: str) -> HTTPException:
    return HTTPException(status.HTTP_422_UNPROCESSABLE_CONTENT, mensaje)


def digito_nit(nit: str) -> int:
    """Dígito de verificación de un NIT de 9 dígitos (algoritmo de la DIAN)."""
    pesos = (41, 37, 29, 23, 19, 17, 13, 7, 3)
    resto = sum(int(d) * p for d, p in zip(nit, pesos, strict=True)) % 11
    return resto if resto < 2 else 11 - resto
