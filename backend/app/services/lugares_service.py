"""Mi zona: detecta el lugar de la persona (GPS o barrio de registro) y resume sus reportes.

Un "lugar" es una zona monitoreada (Caño Juan Angola, Playa de Marbella...) o un barrio.
Las cifras son de los últimos 30 días y se calculan con los reportes reales.
"""

from datetime import UTC, datetime, timedelta

from fastapi import HTTPException, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.models import Barrio, Reporte, Usuario, Zona
from app.models.enums import EstadoReporte, FuenteReporte
from app.services.reportes_service import buscar_lugar, distancia_km

RADIO_KM = 3.0
ACTIVOS = (EstadoReporte.en_revision, EstadoReporte.en_recoleccion)


def _mas_cercano(db: Session, lat: float, lng: float) -> tuple[Zona | None, Barrio | None, float, str | None]:
    """Zona o barrio más cercano a menos de 3 km (si hay empate gana la zona).
    Devuelve también la distancia y el nombre del más cercano aunque esté lejos."""
    candidatos: list[tuple[float, Zona | None, Barrio | None]] = []
    for z in db.scalars(select(Zona).where(Zona.activa, Zona.latitud.is_not(None))):
        candidatos.append((distancia_km(lat, lng, float(z.latitud), float(z.longitud)), z, None))
    for b in db.scalars(select(Barrio).where(Barrio.latitud.is_not(None))):
        candidatos.append((distancia_km(lat, lng, float(b.latitud), float(b.longitud)) + 0.001, None, b))
    if not candidatos:
        return None, None, 0, None
    km, zona, barrio = min(candidatos, key=lambda c: c[0])
    nombre = zona.nombre if zona else barrio.nombre
    return (zona, barrio, km, nombre) if km <= RADIO_KM else (None, None, km, nombre)


def resumen(db: Session, usuario: Usuario, *, lat: float | None, lng: float | None, lugar: str | None) -> dict:
    origen = "lista"
    zona = barrio = None
    if lugar:
        zona, barrio = buscar_lugar(db, lugar)
        if zona is None and barrio is None:
            raise HTTPException(status.HTTP_404_NOT_FOUND, "Ese barrio o zona no existe.")
    elif lat is not None and lng is not None:
        zona, barrio, km, cercana = _mas_cercano(db, lat, lng)
        origen = "gps"
        if zona is None and barrio is None:
            # Fuera de las zonas: igual se devuelve la ubicación para mostrarla en el mapa
            return {
                "nombre": "Tu ubicación", "tipo": "fuera", "origen": "gps",
                "latitud": lat, "longitud": lng,
                "cercana": cercana, "distancia_km": round(km, 1),
                "nivel_actual": None, "activos": 0, "criticos": 0, "vecinos": 0,
                "nivel_promedio": None, "respuesta_dias": None, "limpios": 0, "total": 0,
            }
    elif usuario.barrio_id is not None:
        barrio = db.get(Barrio, usuario.barrio_id)
        zona, barrio = buscar_lugar(db, barrio.nombre)   # si el barrio también es zona, se usa la zona
        origen = "registro"
    else:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Activa el GPS o elige tu barrio en la lista.")

    filtro = Reporte.zona_id == zona.id if zona else Reporte.barrio_id == barrio.id
    desde = datetime.now(UTC) - timedelta(days=30)
    del_mes = (filtro, Reporte.creado_en >= desde, Reporte.estado != EstadoReporte.rechazado)

    activos = db.scalar(select(func.count()).where(filtro, Reporte.estado.in_(ACTIVOS))) or 0
    criticos = db.scalar(select(func.count()).where(filtro, Reporte.estado.in_(ACTIVOS), Reporte.nivel >= 4)) or 0
    vecinos = db.scalar(
        select(func.count(func.distinct(Reporte.usuario_id))).where(
            filtro, Reporte.creado_en >= desde, Reporte.fuente == FuenteReporte.comunidad
        )
    ) or 0
    promedio = db.scalar(select(func.avg(Reporte.nivel)).where(*del_mes))
    respuesta = db.scalar(
        select(func.avg(func.extract("epoch", Reporte.revisado_en - Reporte.creado_en))).where(
            filtro, Reporte.revisado_en >= desde
        )
    )
    total = db.scalar(select(func.count()).where(*del_mes)) or 0
    limpios = db.scalar(select(func.count()).where(*del_mes, Reporte.estado == EstadoReporte.limpio)) or 0

    lugar_lat = (zona or barrio).latitud
    lugar_lng = (zona or barrio).longitud
    return {
        "nombre": zona.nombre if zona else barrio.nombre,
        "tipo": "zona" if zona else "barrio",   # zona | barrio | fuera
        "origen": origen,   # gps | registro | lista
        # Con GPS se muestra dónde está la persona; si no, el centro del lugar
        "latitud": lat if origen == "gps" else (float(lugar_lat) if lugar_lat is not None else None),
        "longitud": lng if origen == "gps" else (float(lugar_lng) if lugar_lng is not None else None),
        "cercana": None,
        "distancia_km": None,
        "nivel_actual": zona.nivel_actual if zona else None,
        "activos": activos,
        "criticos": criticos,
        "vecinos": vecinos,
        "nivel_promedio": round(float(promedio), 1) if promedio is not None else None,
        "respuesta_dias": round(float(respuesta) / 86400, 1) if respuesta is not None else None,
        "limpios": limpios,
        "total": total,
    }
