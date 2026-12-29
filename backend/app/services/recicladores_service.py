"""Recicladores con cuenta propia y su relación con los centros.

Una persona tiene una sola ficha (tabla recicladores), la haya creado el centro o ella misma:
  - El centro ya la registró: crea su cuenta con cédula + carnet y ve todo su historial.
  - Se registra sola: queda por su cuenta y puede pedir entrar a un centro cuando quiera.
"""

from uuid import UUID

from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.security import hashear_password
from app.models import CodigoQR, Entrega, Organizacion, Reciclador, SalidaSaco, Usuario, Zona
from app.models.enums import EstadoCodigoQR, RolUsuario, TipoCodigoQR, TipoOrganizacion
from app.schemas.auth import Sesion
from app.schemas.centros import RastreoCrear, RegistroReciclador
from app.services import acopio_service, auth_service, centros_service, impacto_service, sacos_service
from app.services.comun import ahora, conflicto, no_existe, num


def _centro_abierto(db: Session, acopio_id: UUID) -> Organizacion:
    centro = db.get(Organizacion, acopio_id)
    if centro is None or centro.tipo != TipoOrganizacion.acopio or not centro.activa \
            or centro.estado_validacion != "aprobado":
        raise no_existe("Ese centro no está disponible.")
    return centro


def registrar(db: Session, datos: RegistroReciclador) -> Sesion:
    correo = str(datos.correo).lower() if datos.correo else None
    auth_service._verificar_duplicados(db, datos.documento, datos.celular, correo)
    carnet = (datos.carnet or "").strip().upper()

    persona = db.scalar(select(Reciclador).where(Reciclador.documento == datos.documento).with_for_update(of=Reciclador))
    if persona is not None:
        # Pedir también el carnet evita que alguien vea los ingresos de otro solo con saber su cédula
        if persona.carnet is None or persona.carnet.codigo != carnet:
            raise conflicto("Un centro ya te registró con esa cédula. Escribe el código de tu carnet para ver tu historial.")
    elif carnet:
        raise conflicto("Ese carnet no está a nombre de esa cédula. Pide en tu centro que agreguen tu cédula, "
                        "o deja el carnet vacío.")

    barrio = None if (datos.barrio or "").strip().lower() == "otro" else auth_service._buscar_barrio(db, datos)
    usuario = Usuario(
        nombre=datos.nombre, documento=datos.documento, celular=datos.celular, correo=correo,
        password_hash=hashear_password(datos.password), rol=RolUsuario.reciclador,
        barrio_id=barrio.id if barrio else None, acepto_terminos_en=ahora(), ultimo_ingreso_en=ahora(),
    )
    db.add(usuario)
    try:
        db.flush()
    except IntegrityError:
        raise conflicto("Ya existe una cuenta con esos datos.") from None
    if persona is None:
        persona = Reciclador(nombre=datos.nombre, documento=datos.documento, registrado_por=usuario.id)
        db.add(persona)
    persona.usuario_id = usuario.id
    if datos.acopio_id is not None and persona.acopio_id is None:
        persona.acopio_solicitado_id = _centro_abierto(db, datos.acopio_id).id
        persona.solicitado_en = ahora()
    db.flush()
    db.refresh(usuario)
    return auth_service._sesion(usuario, recordarme=False)


def _mio(db: Session, usuario: Usuario) -> Reciclador:
    persona = db.scalar(select(Reciclador).where(Reciclador.usuario_id == usuario.id))
    if persona is None:
        raise no_existe("Tu cuenta no tiene ficha de reciclador. Habla con el administrador.")
    return persona


def _saco_afuera(db: Session, persona: Reciclador) -> SalidaSaco | None:
    return db.scalar(select(SalidaSaco).where(SalidaSaco.reciclador_id == persona.id, SalidaSaco.devuelto_en.is_(None)))


def panel(db: Session, usuario: Usuario) -> dict:
    persona = _mio(db, usuario)
    centros = {c["id"]: c for c in centros_service.aprobados(db)}
    saco = _saco_afuera(db, persona)
    entregas = db.execute(
        select(Entrega, Organizacion.nombre, Zona.nombre)
        .join(Organizacion, Organizacion.id == Entrega.acopio_id).outerjoin(Zona, Zona.id == Entrega.zona_id)
        .where(Entrega.reciclador_id == persona.id).order_by(Entrega.creado_en.desc()).limit(50)
    ).all()

    def centro(centro_id):
        if centro_id is None:
            return None
        if centro_id in centros:
            return centros[centro_id]
        return {"id": centro_id, "nombre": db.get(Organizacion, centro_id).nombre}

    return {
        "nombre": persona.nombre, "carnet": persona.carnet.codigo if persona.carnet else None,
        "tag": bool(persona.carnet and persona.carnet.tag_uid), "desde": persona.creado_en, "grupo": persona.grupo.nombre if persona.grupo else None,
        "centro": centro(persona.acopio_id), "solicitud": centro(persona.acopio_solicitado_id),
        "centros": list(centros.values()),
        "saco": sacos_service.salidas(db, SalidaSaco.id == saco.id)[0] if saco else None,
        "resumen": impacto_service.resumen(db, reciclador_id=persona.id),
        "precios": acopio_service.precios(db, persona.acopio_id),
        "entregas": [
            {"codigo": e.codigo, "fecha": e.creado_en, "centro": acopio, "lugar": zona, "grado": e.grado.value,
             "bono": e.bono_zona, "total": e.total_pagado,
             "lineas": [{"material": x.material.value, "kg": num(x.kg), "aceptado": x.aceptado,
                         "precio_kg": x.precio_kg, "subtotal": x.subtotal} for x in e.lineas]}
            for e, acopio, zona in entregas
        ],
    }


def solicitar(db: Session, usuario: Usuario, acopio_id: UUID) -> dict:
    persona = _mio(db, usuario)
    if persona.acopio_id == acopio_id:
        raise conflicto("Ya estás en ese centro.")
    if _saco_afuera(db, persona):
        raise conflicto("Devuelve tu saco antes de cambiar de centro.")
    persona.acopio_solicitado_id, persona.solicitado_en = _centro_abierto(db, acopio_id).id, ahora()
    db.flush()
    return panel(db, usuario)


def cancelar_solicitud(db: Session, usuario: Usuario) -> dict:
    persona = _mio(db, usuario)
    persona.acopio_solicitado_id = persona.solicitado_en = None
    db.flush()
    return panel(db, usuario)


def rastrear(db: Session, usuario: Usuario, datos: RastreoCrear) -> dict:
    return sacos_service.rastrear(db, usuario, _saco_afuera(db, _mio(db, usuario)), datos)


# ---- Lado del centro -------------------------------------------------------------
def solicitudes(db: Session, acopio_id: UUID) -> list[dict]:
    return [
        {"id": r.id, "nombre": r.nombre, "documento": r.documento, "carnet": r.carnet.codigo if r.carnet else None,
         "solicitado_en": r.solicitado_en}
        for r in db.scalars(select(Reciclador).where(Reciclador.acopio_solicitado_id == acopio_id)
                            .order_by(Reciclador.solicitado_en))
    ]


def _solicitud(db: Session, usuario: Usuario, reciclador_id: UUID) -> Reciclador:
    persona = db.scalar(select(Reciclador).where(
        Reciclador.id == reciclador_id, Reciclador.acopio_solicitado_id == usuario.organizacion_id
    ).with_for_update(of=Reciclador))
    if persona is None:
        raise no_existe("Esa solicitud ya no está.")
    return persona


def entrar(db: Session, usuario: Usuario, persona: Reciclador, carnet: str | None) -> Reciclador:
    """Deja a la persona en el centro del operador. Si no tiene carnet, se le asigna uno de la reserva."""
    if _saco_afuera(db, persona):
        raise conflicto("Esa persona tiene un saco de otro centro sin devolver.")
    if persona.carnet_id is None:
        if not carnet:
            raise conflicto("Asígnale un carnet.")
        qr = acopio_service._codigo_libre(db, usuario, carnet, TipoCodigoQR.carnet)
        persona.carnet_id = qr.id
    else:
        qr = db.get(CodigoQR, persona.carnet_id)
    qr.estado, qr.acopio_id = EstadoCodigoQR.asignado, usuario.organizacion_id
    if persona.acopio_id != usuario.organizacion_id:
        persona.grupo_id = None
    persona.acopio_id = usuario.organizacion_id
    persona.acopio_solicitado_id = persona.solicitado_en = None
    db.flush()
    db.refresh(persona)
    return persona


def aceptar(db: Session, usuario: Usuario, reciclador_id: UUID, carnet: str | None) -> dict:
    persona = entrar(db, usuario, _solicitud(db, usuario, reciclador_id), carnet)
    return {"id": persona.id, "nombre": persona.nombre, "carnet": persona.carnet.codigo}


def rechazar(db: Session, usuario: Usuario, reciclador_id: UUID) -> None:
    persona = _solicitud(db, usuario, reciclador_id)
    persona.acopio_solicitado_id = persona.solicitado_en = None


def agregar_documento(db: Session, usuario: Usuario, carnet: str, documento: str) -> dict:
    """Completa la cédula. Si la persona ya se había registrado sola, las dos fichas se vuelven una."""
    persona = acopio_service._reciclador(db, usuario, carnet)
    if persona.documento and persona.documento != documento:
        raise conflicto("Esa persona ya tiene cédula registrada.")
    otra = db.scalar(select(Reciclador).where(Reciclador.documento == documento, Reciclador.id != persona.id))
    if otra is not None:
        if otra.carnet_id is not None or otra.acopio_id is not None or persona.usuario_id is not None:
            raise conflicto("Ya hay un reciclador registrado con esa cédula.")
        cuenta = otra.usuario_id
        db.delete(otra)       # sin carnet nunca tuvo sacos ni entregas: no se pierde nada
        db.flush()
        persona.usuario_id = cuenta
    persona.documento = documento
    db.flush()
    return {"carnet": carnet.upper(), "documento": True}
