"""Reglas de los reportes de basura.

Flujo:
  comunidad envía foto + nivel + GPS  ->  estado en_revision
  admin valida                         ->  en_recoleccion y la zona toma el nivel del reporte
  admin rechaza (con motivo)           ->  rechazado
  (luego) recolección terminada        ->  limpio
"""

import math
from datetime import UTC, datetime
from decimal import Decimal
from uuid import UUID

from fastapi import HTTPException, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.models import Barrio, Parametro, Reporte, ReporteFoto, ReporteResiduo, Usuario, VueloDron, Zona, ZonaNivel
from app.models.enums import EstadoReporte, EstadoVuelo, FuenteReporte, TipoResiduo
from app.schemas.reportes import MisReportes, ReporteSalida, ResumenReportes
from app.services.storage import url_publica

RADIO_ZONA_KM = 3.0   # igual que nearestZone() del front


def distancia_km(lat1: float, lng1: float, lat2: float, lng2: float) -> float:
    """Distancia real entre dos coordenadas (fórmula de haversine)."""
    r = 6371.0
    p1, p2 = math.radians(lat1), math.radians(lat2)
    dp, dl = math.radians(lat2 - lat1), math.radians(lng2 - lng1)
    a = math.sin(dp / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
    return 2 * r * math.asin(math.sqrt(a))


def zona_mas_cercana(db: Session, lat: float, lng: float) -> Zona | None:
    """Zona activa más cercana a las coordenadas, o None si ninguna está a menos de 3 km."""
    zonas = db.scalars(select(Zona).where(Zona.activa, Zona.latitud.is_not(None))).all()
    mejor, mejor_km = None, RADIO_ZONA_KM
    for zona in zonas:
        km = distancia_km(lat, lng, float(zona.latitud), float(zona.longitud))
        if km < mejor_km:
            mejor, mejor_km = zona, km
    return mejor


def buscar_lugar(db: Session, nombre: str) -> tuple[Zona | None, Barrio | None]:
    """Busca primero una zona monitoreada y si no, un barrio, sin importar mayúsculas."""
    nombre = nombre.strip().lower()
    zona = db.scalar(select(Zona).where(func.lower(Zona.nombre) == nombre, Zona.activa))
    if zona is not None:
        return zona, None
    return None, db.scalar(select(Barrio).where(func.lower(Barrio.nombre) == nombre))


def a_salida(reporte: Reporte) -> ReporteSalida:
    return ReporteSalida(
        id=reporte.id,
        codigo=reporte.codigo,
        fuente=reporte.fuente,
        nivel=reporte.nivel,
        estado=reporte.estado,
        zona_id=reporte.zona_id,
        zona=reporte.zona.nombre if reporte.zona else None,
        barrio=reporte.barrio.nombre if reporte.barrio else None,
        latitud=reporte.latitud,
        longitud=reporte.longitud,
        referencia=reporte.referencia,
        residuos=[r.residuo for r in reporte.residuos],
        fotos=[url_publica(f.ruta) for f in reporte.fotos],
        vuelo=reporte.vuelo.codigo if reporte.vuelo else None,
        motivo_rechazo=reporte.motivo_rechazo,
        creado_en=reporte.creado_en,
    )


def crear_reporte_comunidad(
    db: Session,
    usuario: Usuario,
    *,
    nivel: int,
    ruta_foto: str,
    latitud: float | None,
    longitud: float | None,
    zona_id: UUID | None,
    barrio_id: int | None,
    residuos: list[TipoResiduo],
    lugar: str | None = None,
    referencia: str | None = None,
) -> Reporte:
    zona = None
    if lugar:
        # El front manda el nombre que eligió en la lista: puede ser una zona o un barrio
        zona, barrio = buscar_lugar(db, lugar)
        if zona is None and barrio is None:
            raise HTTPException(status.HTTP_422_UNPROCESSABLE_CONTENT, "Elige un barrio o zona de la lista.")
        barrio_id = barrio.id if barrio else None
    elif zona_id is not None:
        zona = db.get(Zona, zona_id)
        if zona is None or not zona.activa:
            raise HTTPException(status.HTTP_404_NOT_FOUND, "La zona no existe.")
    elif latitud is not None and longitud is not None:
        zona = zona_mas_cercana(db, latitud, longitud)

    if barrio_id is not None and db.get(Barrio, barrio_id) is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "El barrio no existe.")
    if zona is None and barrio_id is None:
        barrio_id = usuario.barrio_id   # cae al barrio con el que se registró
    if zona is None and barrio_id is None:
        raise HTTPException(
            status.HTTP_422_UNPROCESSABLE_CONTENT,
            "No pudimos ubicar el reporte. Activa el GPS o elige la zona.",
        )

    reporte = Reporte(
        fuente=FuenteReporte.comunidad,
        usuario_id=usuario.id,
        zona_id=zona.id if zona else None,
        barrio_id=barrio_id,
        nivel=nivel,
        referencia=(referencia or "").strip() or None,
        latitud=Decimal(str(round(latitud, 6))) if latitud is not None else None,
        longitud=Decimal(str(round(longitud, 6))) if longitud is not None else None,
        fotos=[ReporteFoto(ruta=ruta_foto)],
        residuos=[ReporteResiduo(residuo=r) for r in dict.fromkeys(residuos)],
    )
    db.add(reporte)
    db.flush()
    db.refresh(reporte)
    return reporte


def mis_reportes(db: Session, usuario: Usuario) -> MisReportes:
    reportes = db.scalars(
        select(Reporte).where(Reporte.usuario_id == usuario.id).order_by(Reporte.creado_en.desc())
    ).all()
    meta = db.scalar(select(Parametro.valor).where(Parametro.clave == "reportes_beneficio_comunidad"))
    meta = int(meta or 10)

    enviados = len(reportes)
    verificados = sum(r.estado in (EstadoReporte.en_recoleccion, EstadoReporte.limpio) for r in reportes)
    hace_30 = datetime.now(UTC).timestamp() - 30 * 86400
    resumen = ResumenReportes(
        enviados=enviados,
        verificados=verificados,
        limpios=sum(r.estado == EstadoReporte.limpio for r in reportes),
        ultimos_30_dias=sum(r.creado_en.timestamp() >= hace_30 for r in reportes),
        porcentaje_verificados=round(100 * verificados / enviados) if enviados else 0,
        meta_beneficio=meta,
        faltan_para_beneficio=(meta - verificados % meta) if verificados % meta else (0 if verificados else meta),
    )
    return MisReportes(resumen=resumen, reportes=[a_salida(r) for r in reportes])


def pendientes(db: Session) -> list[Reporte]:
    return list(
        db.scalars(
            select(Reporte).where(Reporte.estado == EstadoReporte.en_revision).order_by(Reporte.creado_en)
        ).all()
    )


def _reporte_en_revision(db: Session, reporte_id: UUID) -> Reporte:
    # with_for_update: si dos admins validan a la vez, el segundo espera y luego ve que ya no está pendiente
    reporte = db.scalar(select(Reporte).where(Reporte.id == reporte_id).with_for_update(of=Reporte))
    if reporte is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "El reporte no existe.")
    if reporte.estado != EstadoReporte.en_revision:
        raise HTTPException(status.HTTP_409_CONFLICT, "Este reporte ya fue revisado.")
    return reporte


def validar(db: Session, reporte_id: UUID, admin: Usuario) -> Reporte:
    reporte = _reporte_en_revision(db, reporte_id)
    ahora = datetime.now(UTC)
    reporte.estado = EstadoReporte.en_recoleccion
    reporte.revisado_por = admin.id
    reporte.revisado_en = ahora

    if reporte.zona is not None:
        reporte.zona.nivel_actual = reporte.nivel
        reporte.zona.nivel_actualizado_en = ahora
        db.add(ZonaNivel(zona_id=reporte.zona_id, nivel=reporte.nivel, reporte_id=reporte.id))
    if reporte.vuelo is not None:
        reporte.vuelo.estado = EstadoVuelo.validada
    db.flush()
    return reporte


def rechazar(db: Session, reporte_id: UUID, admin: Usuario, motivo: str) -> Reporte:
    reporte = _reporte_en_revision(db, reporte_id)
    reporte.estado = EstadoReporte.rechazado
    reporte.motivo_rechazo = motivo
    reporte.revisado_por = admin.id
    reporte.revisado_en = datetime.now(UTC)
    if reporte.vuelo is not None:
        reporte.vuelo.estado = EstadoVuelo.rechazada
    db.flush()
    return reporte


def conteo_por_fuente(db: Session) -> list[dict]:
    """Tabla "Conteo de reportes" del admin: pendientes / validados / rechazados por fuente."""
    filas = db.execute(
        select(Reporte.fuente, Reporte.estado, func.count()).group_by(Reporte.fuente, Reporte.estado)
    ).all()
    tabla = {f: {"fuente": f.value, "pendientes": 0, "validados": 0, "rechazados": 0} for f in FuenteReporte}
    for fuente, estado, n in filas:
        if estado == EstadoReporte.en_revision:
            tabla[fuente]["pendientes"] += n
        elif estado == EstadoReporte.rechazado:
            tabla[fuente]["rechazados"] += n
        else:
            tabla[fuente]["validados"] += n
    return list(tabla.values())


# ---- Vuelos de dron --------------------------------------------------------------
def crear_vuelo(db: Session, admin: Usuario, *, zona_id: UUID, nivel: int, rutas_fotos: list[str]) -> VueloDron:
    """Un vuelo crea un reporte de fuente dron que queda en Reportes pendientes."""
    zona = db.get(Zona, zona_id)
    if zona is None or not zona.activa:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "La zona no existe.")
    vuelo = VueloDron(zona_id=zona.id, nivel=nivel, subido_por=admin.id)
    db.add(vuelo)
    db.flush()
    db.add(Reporte(
        fuente=FuenteReporte.dron,
        vuelo_id=vuelo.id,
        zona_id=zona.id,
        nivel=nivel,
        fotos=[ReporteFoto(ruta=r) for r in rutas_fotos],
    ))
    db.flush()
    db.refresh(vuelo)
    return vuelo


def listar_vuelos(db: Session) -> list[dict]:
    filas = db.execute(
        select(VueloDron, func.count(ReporteFoto.id))
        .outerjoin(Reporte, Reporte.vuelo_id == VueloDron.id)
        .outerjoin(ReporteFoto, ReporteFoto.reporte_id == Reporte.id)
        .group_by(VueloDron.id)
        .order_by(VueloDron.creado_en.desc())
    ).unique().all()
    return [
        {"id": v.id, "codigo": v.codigo, "zona_id": v.zona_id, "zona": v.zona.nombre, "nivel": v.nivel,
         "estado": v.estado.value, "fotos": n, "creado_en": v.creado_en}
        for v, n in filas
    ]
