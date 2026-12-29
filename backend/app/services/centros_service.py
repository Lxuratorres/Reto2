"""Centros de aprovechamiento: inscripción, documentos, validación del admin y ficha pública verificable.

Camino:  inscripción (pendiente) -> el admin revisa los documentos -> aprobado | rechazado con motivo
Un centro rechazado corrige, sube lo que falta y vuelve a pedir la revisión.
"""

from uuid import UUID

from fastapi import HTTPException
from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.security import hashear_password
from app.models import Lote, Organizacion, OrganizacionDocumento, Usuario
from app.models.enums import EstadoLote, RolUsuario, TipoOrganizacion
from app.schemas.auth import Sesion
from app.schemas.centros import CentroInscripcion
from app.services import auth_service, documentos, impacto_service
from app.services.comun import ahora, conflicto, invalido, no_existe, num

TIPOS_DOCUMENTO = {
    "rut": "RUT",
    "camara_comercio": "Certificado de Cámara de Comercio",
    "cedula_representante": "Cédula del representante legal",
    "registro_eca": "Registro como estación de clasificación y aprovechamiento (ECA)",
    "uso_suelo": "Concepto de uso del suelo",
    "calibracion_bascula": "Certificado de calibración de la báscula",
    "otro": "Otro documento",
}
OBLIGATORIOS = ("rut", "camara_comercio", "cedula_representante")


def _documentos(db: Session, organizacion_id: UUID) -> list[OrganizacionDocumento]:
    return list(db.scalars(
        select(OrganizacionDocumento).where(OrganizacionDocumento.organizacion_id == organizacion_id)
        .order_by(OrganizacionDocumento.creado_en.desc())
    ))


def _faltan(docs: list[OrganizacionDocumento]) -> list[str]:
    tiene = {d.tipo for d in docs}
    return [t for t in OBLIGATORIOS if t not in tiene]


def ficha(db: Session, centro: Organizacion) -> dict:
    """Lo que ven el propio centro y el admin."""
    docs = _documentos(db, centro.id)
    return {
        "id": centro.id, "codigo": centro.codigo, "nombre": centro.nombre, "nit": centro.nit,
        "direccion": centro.direccion, "horario": centro.horario, "materiales": centro.materiales_recibidos,
        "representante": centro.representante, "telefono": centro.telefono, "correo": centro.correo,
        "latitud": centro.latitud, "longitud": centro.longitud,
        "estado": centro.estado_validacion, "motivo": centro.motivo_validacion, "validado_en": centro.validado_en,
        "inscrito_en": centro.creado_en, "activa": centro.activa,
        "documentos": [{"id": d.id, "tipo": d.tipo, "nombre": TIPOS_DOCUMENTO[d.tipo], "archivo": d.nombre_archivo,
                        "creado_en": d.creado_en} for d in docs],
        "tipos_documento": [{"valor": v, "etiqueta": e, "obligatorio": v in OBLIGATORIOS}
                            for v, e in TIPOS_DOCUMENTO.items()],
        "faltan": [TIPOS_DOCUMENTO[t] for t in _faltan(docs)],
    }


def _guardar_documento(db: Session, centro_id: UUID, tipo: str, leido: documentos.ArchivoLeido,
                       usuario_id: UUID) -> OrganizacionDocumento:
    doc = OrganizacionDocumento(organizacion_id=centro_id, tipo=tipo, nombre_archivo=leido.nombre,
                                ruta=documentos.guardar(leido, "centros"), subido_por=usuario_id)
    db.add(doc)
    db.flush()
    return doc


def inscribir(db: Session, datos: CentroInscripcion, archivos: dict[str, documentos.ArchivoLeido]) -> Sesion:
    """Crea el centro en estado pendiente y la cuenta de su representante, con los documentos."""
    correo = str(datos.correo).lower()
    auth_service._verificar_duplicados(db, datos.documento, datos.celular, correo)
    if db.scalar(select(Organizacion.id).where(func.regexp_replace(Organizacion.nit, r"\D", "", "g").like(f"{datos.nit}%"))):
        raise conflicto("Ya hay una organización inscrita con ese NIT.")

    centro = Organizacion(
        nombre=datos.nombre, nit=datos.nit, tipo=TipoOrganizacion.acopio, direccion=datos.direccion,
        horario=datos.horario, materiales_recibidos=datos.materiales, representante=datos.representante,
        telefono=datos.celular, correo=correo, latitud=datos.latitud, longitud=datos.longitud,
        estado_validacion="pendiente",
    )
    db.add(centro)
    try:
        db.flush()
        usuario = Usuario(
            nombre=datos.representante, documento=datos.documento, celular=datos.celular, correo=correo,
            password_hash=hashear_password(datos.password), rol=RolUsuario.acopio, organizacion_id=centro.id,
            acepto_terminos_en=ahora(), ultimo_ingreso_en=ahora(),
        )
        db.add(usuario)
        db.flush()
    except IntegrityError:
        raise conflicto("Ya existe una cuenta con esos datos.") from None
    # Los archivos se guardan al final: si algún dato estaba mal, no queda nada suelto en el almacén
    for tipo, leido in archivos.items():
        _guardar_documento(db, centro.id, tipo, leido, usuario.id)
    db.refresh(usuario)
    return auth_service._sesion(usuario, recordarme=False)


def subir_documento(db: Session, usuario: Usuario, tipo: str, leido: documentos.ArchivoLeido) -> dict:
    if tipo not in TIPOS_DOCUMENTO:
        raise invalido("Elige qué documento es.")
    if len(_documentos(db, usuario.organizacion_id)) >= 30:
        raise conflicto("Ya hay 30 documentos cargados. Escríbele al administrador.")
    _guardar_documento(db, usuario.organizacion_id, tipo, leido, usuario.id)
    return ficha(db, usuario.organizacion)


def pedir_revision(db: Session, usuario: Usuario) -> dict:
    centro = db.get(Organizacion, usuario.organizacion_id)
    if centro.estado_validacion != "rechazado":
        raise conflicto("Tu centro ya está en revisión o aprobado.")
    if faltan := _faltan(_documentos(db, centro.id)):
        raise conflicto("Falta: " + ", ".join(TIPOS_DOCUMENTO[t] for t in faltan) + ".")
    centro.estado_validacion = "pendiente"
    db.flush()
    return ficha(db, centro)


def descargar_documento(db: Session, usuario: Usuario, documento_id: UUID):
    """Solo el propio centro y el admin."""
    doc = db.get(OrganizacionDocumento, documento_id)
    if doc is None or (usuario.rol != RolUsuario.admin and doc.organizacion_id != usuario.organizacion_id):
        raise no_existe("Ese documento no existe.")
    return documentos.descargar(doc.ruta, doc.nombre_archivo)


# ---- Admin ---------------------------------------------------------------------
def listar(db: Session) -> list[dict]:
    orden = {"pendiente": 0, "rechazado": 1, "aprobado": 2}
    centros = db.scalars(select(Organizacion).where(Organizacion.tipo == TipoOrganizacion.acopio)
                         .order_by(Organizacion.creado_en)).all()
    return [ficha(db, c) for c in sorted(centros, key=lambda c: orden[c.estado_validacion])]


def decidir(db: Session, admin: Usuario, centro_id: UUID, aprobar: bool, motivo: str | None) -> dict:
    centro = db.scalar(select(Organizacion).where(
        Organizacion.id == centro_id, Organizacion.tipo == TipoOrganizacion.acopio).with_for_update())
    if centro is None:
        raise no_existe("Ese centro no existe.")
    if aprobar:
        if centro.estado_validacion == "aprobado":
            raise conflicto("Ese centro ya está aprobado.")
        if faltan := _faltan(_documentos(db, centro.id)):
            raise conflicto("No se puede aprobar. Falta: " + ", ".join(TIPOS_DOCUMENTO[t] for t in faltan) + ".")
    elif not motivo:
        raise invalido("Escribe por qué, para que el centro sepa qué corregir.")
    centro.estado_validacion = "aprobado" if aprobar else "rechazado"
    centro.motivo_validacion = None if aprobar else motivo
    centro.validado_por, centro.validado_en = admin.id, ahora()
    db.flush()
    return ficha(db, centro)


# ---- Público -------------------------------------------------------------------
def aprobados(db: Session) -> list[dict]:
    """Centros a los que se puede inscribir una persona recicladora."""
    return [
        {"id": c.id, "codigo": c.codigo, "nombre": c.nombre, "direccion": c.direccion, "horario": c.horario,
         "materiales": c.materiales_recibidos, "latitud": c.latitud, "longitud": c.longitud}
        for c in db.scalars(select(Organizacion).where(
            Organizacion.tipo == TipoOrganizacion.acopio, Organizacion.activa,
            Organizacion.estado_validacion == "aprobado").order_by(Organizacion.nombre))
    ]


def verificacion(db: Session, codigo: str) -> dict:
    """Ficha que abre una empresa para comprobar el centro. Sin nombres ni datos de personas."""
    centro = db.scalar(select(Organizacion).where(Organizacion.codigo == codigo.strip().upper()))
    if centro is None:
        raise HTTPException(404, "Ese centro no existe.")
    vigente = centro.activa and centro.estado_validacion == "aprobado"
    datos = {"codigo": centro.codigo, "nombre": centro.nombre, "vigente": vigente,
             "estado": centro.estado_validacion if centro.activa else "inactivo"}
    if not vigente:
        return datos
    docs = _documentos(db, centro.id)
    lotes = db.scalars(
        select(Lote).where(Lote.acopio_id == centro.id, Lote.certificado.has()).order_by(Lote.creado_en.desc()).limit(20)
    ).all()
    return {
        **datos, "nit": centro.nit, "direccion": centro.direccion, "horario": centro.horario,
        "materiales": centro.materiales_recibidos, "latitud": centro.latitud, "longitud": centro.longitud,
        "validado_en": centro.validado_en,
        "documentos": [TIPOS_DOCUMENTO[t] for t in TIPOS_DOCUMENTO if t != "otro" and any(d.tipo == t for d in docs)],
        "impacto": impacto_service.resumen(db, acopio_id=centro.id),
        "lotes": [{"codigo": x.codigo, "material": x.material.value, "grado": x.grado.value, "kg": num(x.kg),
                   "certificado": x.certificado.numero, "estado": x.estado.value}
                  for x in lotes if x.estado != EstadoLote.recolectado],
    }
