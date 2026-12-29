"""Inventario de códigos QR del centro y rastro de cada saco.

El QR del saco solo guarda su código (CTG-SAC-014). De quién es, a dónde va y qué trajo vive en la base:
así el mismo saco se reutiliza y quien encuentre uno en la calle no ve datos personales al leerlo.
"""

from collections import defaultdict
from uuid import UUID

from sqlalchemy import and_, func, or_, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.models import (
    CodigoQR,
    Entrega,
    EntregaLinea,
    Organizacion,
    PublicacionMaterial,
    Reciclador,
    SacoRastreo,
    SalidaSaco,
    Usuario,
    Zona,
    ZonaNivel,
)
from app.models.enums import EstadoCodigoQR, TipoCodigoQR
from app.schemas.centros import DestinoCrear, RastreoCrear
from app.services import codigos_service, reportes_service
from app.services.comun import ahora, conflicto, no_existe, num


def _rastreos(db: Session, salida_ids: list[UUID]) -> dict[UUID, list[dict]]:
    puntos: dict[UUID, list[dict]] = defaultdict(list)
    if salida_ids:
        for r, zona in db.execute(
            select(SacoRastreo, Zona.nombre).outerjoin(Zona, Zona.id == SacoRastreo.zona_id)
            .where(SacoRastreo.salida_id.in_(salida_ids)).order_by(SacoRastreo.creado_en, SacoRastreo.id)
        ):
            puntos[r.salida_id].append({"estado": r.estado, "zona": zona, "latitud": r.latitud, "longitud": r.longitud,
                                        "nota": r.nota, "fecha": r.creado_en})
    return puntos


def salidas(db: Session, *condiciones, limite: int = 20) -> list[dict]:
    """Cada viaje de un saco: quién lo llevó, a dónde, por dónde pasó y qué trajo."""
    filas = db.execute(
        select(SalidaSaco, CodigoQR.codigo, Reciclador.nombre, Zona.nombre, Organizacion.nombre)
        .join(CodigoQR, CodigoQR.id == SalidaSaco.saco_id)
        .join(Reciclador, Reciclador.id == SalidaSaco.reciclador_id)
        .outerjoin(Zona, Zona.id == SalidaSaco.zona_destino_id)
        .outerjoin(PublicacionMaterial, PublicacionMaterial.id == SalidaSaco.publicacion_id)
        .outerjoin(Organizacion, Organizacion.id == PublicacionMaterial.organizacion_id)
        .where(*condiciones).order_by(SalidaSaco.entregado_en.desc()).limit(limite)
    ).all()
    ids = [s.id for s, *_ in filas]
    puntos = _rastreos(db, ids)
    recibido = {}
    if ids:
        for salida_id, codigo, pagado, creado, lugar, ok, mal in db.execute(
            select(Entrega.salida_saco_id, Entrega.codigo, Entrega.total_pagado, Entrega.creado_en, Zona.nombre,
                   func.coalesce(func.sum(EntregaLinea.kg).filter(EntregaLinea.aceptado), 0),
                   func.coalesce(func.sum(EntregaLinea.kg).filter(~EntregaLinea.aceptado), 0))
            .outerjoin(EntregaLinea, EntregaLinea.entrega_id == Entrega.id)
            .outerjoin(Zona, Zona.id == Entrega.zona_id)
            .where(Entrega.salida_saco_id.in_(ids)).group_by(Entrega.id, Zona.nombre)
        ):
            recibido[salida_id] = {"codigo": codigo, "pagado": pagado, "fecha": creado, "lugar": lugar,
                                   "kg": num(ok), "kg_rechazados": num(mal)}
    return [
        {"id": s.id, "saco": saco, "reciclador": nombre, "reciclador_id": s.reciclador_id,
         "destino": zona or empresa or "Punto limpio", "entregado_en": s.entregado_en, "devuelto_en": s.devuelto_en,
         "rastreos": puntos[s.id], "recibido": recibido.get(s.id)}
        for s, saco, nombre, zona, empresa in filas
    ]


def inventario(db: Session, usuario: Usuario) -> list[dict]:
    """Carnets y sacos del centro, más los de la reserva común que imprime el admin."""
    acopio_id = usuario.organizacion_id
    codigos = db.scalars(
        select(CodigoQR).where(or_(
            CodigoQR.acopio_id == acopio_id,
            and_(CodigoQR.acopio_id.is_(None), CodigoQR.estado == EstadoCodigoQR.sin_asignar)))
        .order_by(CodigoQR.tipo, CodigoQR.codigo)
    ).all()
    duenos = dict(db.execute(select(Reciclador.carnet_id, Reciclador.nombre)
                             .where(Reciclador.acopio_id == acopio_id, Reciclador.carnet_id.is_not(None))).all())
    afuera = {s["saco"]: s for s in salidas(
        db, SalidaSaco.acopio_id == acopio_id, SalidaSaco.devuelto_en.is_(None), limite=1000)}
    viajes = {s: (n, kg) for s, n, kg in db.execute(
        select(SalidaSaco.saco_id, func.count(func.distinct(SalidaSaco.id)), func.coalesce(func.sum(EntregaLinea.kg), 0))
        .outerjoin(Entrega, Entrega.salida_saco_id == SalidaSaco.id)
        .outerjoin(EntregaLinea, and_(EntregaLinea.entrega_id == Entrega.id, EntregaLinea.aceptado))
        .where(SalidaSaco.acopio_id == acopio_id).group_by(SalidaSaco.saco_id)
    )}
    lista = []
    for c in codigos:
        fuera = afuera.get(c.codigo)
        n, kg = viajes.get(c.id, (0, 0))
        lista.append({
            "codigo": c.codigo, "tag": c.tag_uid, "tipo": c.tipo.value, "estado": c.estado.value, "propio": c.acopio_id is not None,
            "persona": duenos.get(c.id) or (fuera and fuera["reciclador"]),
            "destino": fuera and fuera["destino"], "desde": fuera and fuera["entregado_en"],
            "ultimo_punto": fuera["rastreos"][-1] if fuera and fuera["rastreos"] else None,
            "viajes": n, "kg": num(kg),
        })
    return lista


def generar(db: Session, usuario: Usuario, tipo: TipoCodigoQR, cantidad: int) -> list[str]:
    nuevos = codigos_service.generar(db, usuario, tipo, cantidad, acopio_id=usuario.organizacion_id)
    return [c.codigo for c in nuevos]


def cambiar_estado(db: Session, usuario: Usuario, codigo: str, estado: str) -> dict:
    qr = db.scalar(select(CodigoQR).where(CodigoQR.codigo == codigo.strip().upper()).with_for_update())
    if qr is None or qr.acopio_id not in (None, usuario.organizacion_id):
        raise no_existe("Ese código no está en tu inventario.")
    if qr.estado == EstadoCodigoQR.asignado:
        raise conflicto("Ese código está en uso. Primero recibe el saco.")
    qr.estado, qr.acopio_id = EstadoCodigoQR(estado), usuario.organizacion_id
    db.flush()
    return {"codigo": qr.codigo, "estado": qr.estado.value}


def vincular_tag(db: Session, usuario: Usuario, codigo: str, tag: str | None) -> dict:
    """Une un tag al código. Un tag identifica una sola cosa: un carnet o un saco."""
    qr = db.scalar(select(CodigoQR).where(CodigoQR.codigo == codigo.strip().upper()).with_for_update())
    if qr is None or qr.acopio_id not in (None, usuario.organizacion_id):
        raise no_existe("Ese código no está en tu inventario.")
    if tag is not None:
        otro = db.scalar(select(CodigoQR).where(CodigoQR.tag_uid == tag, CodigoQR.id != qr.id))
        if otro is not None:
            propio = otro.acopio_id in (None, usuario.organizacion_id)
            raise conflicto(f"Ese tag ya está en {otro.codigo}." if propio else "Ese tag ya lo usa otro centro.")
    qr.tag_uid, qr.acopio_id = tag, usuario.organizacion_id
    try:
        db.flush()
    except IntegrityError:
        raise conflicto("Ese tag ya está en uso.") from None
    return {"codigo": qr.codigo, "tag": qr.tag_uid}


def crear_destino(db: Session, usuario: Usuario, datos: DestinoCrear) -> dict:
    """Lugar nuevo para mandar sacos. El nivel es opcional y se puede cambiar después."""
    if db.scalar(select(Zona.id).where(func.lower(Zona.nombre) == datos.nombre.lower())):
        raise conflicto("Ese destino ya existe.")
    zona = Zona(nombre=datos.nombre, tipo=datos.tipo, latitud=datos.latitud, longitud=datos.longitud,
                kg_linea_base=0, kg_actuales=0, nivel_actual=datos.nivel,
                nivel_actualizado_en=ahora() if datos.nivel else None)
    db.add(zona)
    try:
        db.flush()
    except IntegrityError:
        raise conflicto("Ese destino ya existe.") from None
    if datos.nivel:
        db.add(ZonaNivel(zona_id=zona.id, nivel=datos.nivel, usuario_id=usuario.id))
    return {"id": zona.id, "nombre": zona.nombre}


def ficha(db: Session, usuario: Usuario, codigo: str) -> dict:
    """Lo que sale al escanear un saco: su viaje actual y los anteriores."""
    qr = db.scalar(select(CodigoQR).where(CodigoQR.codigo == codigo.strip().upper(), CodigoQR.tipo == TipoCodigoQR.saco))
    if qr is None or qr.acopio_id not in (None, usuario.organizacion_id):
        raise no_existe("Ese saco no es de tu centro.")
    return {"codigo": qr.codigo, "estado": qr.estado.value,
            "viajes": salidas(db, SalidaSaco.saco_id == qr.id, SalidaSaco.acopio_id == usuario.organizacion_id)}


def rastrear(db: Session, usuario: Usuario, salida: SalidaSaco | None, datos: RastreoCrear) -> dict:
    if salida is None:
        raise conflicto("Ese saco no está afuera.")
    zona_id = datos.zona_id
    if zona_id is not None and db.get(Zona, zona_id) is None:
        raise no_existe("Esa zona no existe.")
    if zona_id is None and datos.latitud is not None and datos.longitud is not None:
        cerca = reportes_service.zona_mas_cercana(db, float(datos.latitud), float(datos.longitud))
        zona_id = cerca.id if cerca else None
    db.add(SacoRastreo(salida_id=salida.id, estado=datos.estado, zona_id=zona_id, nota=datos.nota or None,
                       latitud=datos.latitud, longitud=datos.longitud, registrado_por=usuario.id))
    db.flush()
    return salidas(db, SalidaSaco.id == salida.id)[0]


def rastrear_por_codigo(db: Session, usuario: Usuario, codigo: str, datos: RastreoCrear) -> dict:
    salida = db.scalar(
        select(SalidaSaco).join(CodigoQR, CodigoQR.id == SalidaSaco.saco_id)
        .where(CodigoQR.codigo == codigo.strip().upper(), SalidaSaco.acopio_id == usuario.organizacion_id,
               SalidaSaco.devuelto_en.is_(None)))
    return rastrear(db, usuario, salida, datos)
