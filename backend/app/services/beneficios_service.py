"""Beneficios: lo que ganan los recicladores con kilos y la comunidad con reportes verificados.

Recicladores
  Cada beneficio lleva su propia cuenta: suman los kilos aceptados que la persona entregó desde
  que el beneficio existe (y en su zona, si el beneficio es de una sola zona). Al entregarlo se
  descuentan los kilos que pedía, así puede volver a ganarlo.

Comunidad
  Cada reporte verificado (en recolección o limpio) es un punto. Canjear un premio descuenta
  los reportes que pide.
"""

from collections import defaultdict
from datetime import date
from decimal import Decimal
from uuid import UUID

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.models import Beneficio, BeneficioEntrega, Entrega, EntregaLinea, Organizacion, Reciclador, Reporte, Usuario
from app.models.enums import DestinatarioBeneficio, EstadoBeneficio, EstadoReporte, FuenteReporte
from app.services.comun import ahora, conflicto, dia_local, hoy, invalido, no_existe, num

VERIFICADOS = (EstadoReporte.en_recoleccion, EstadoReporte.limpio)


def usados(db: Session, ids: list[UUID] | None = None) -> dict[UUID, int]:
    """Cuántas veces se ha entregado cada beneficio."""
    consulta = select(BeneficioEntrega.beneficio_id, func.count()).group_by(BeneficioEntrega.beneficio_id)
    if ids is not None:
        consulta = consulta.where(BeneficioEntrega.beneficio_id.in_(ids))
    return dict(db.execute(consulta).all())


def vigentes(db: Session, destinatario: DestinatarioBeneficio) -> list[tuple[Beneficio, str | None, int]]:
    """Beneficios activos, sin vencer y con cupos: (beneficio, patrocinador, cupos que quedan)."""
    filas = db.execute(
        select(Beneficio, Organizacion.nombre)
        .outerjoin(Organizacion, Organizacion.id == Beneficio.organizacion_id)
        .where(Beneficio.destinatario == destinatario, Beneficio.estado == EstadoBeneficio.activo,
               Beneficio.vigente_hasta >= hoy())
        .order_by(Beneficio.creado_en, Beneficio.nombre)
    ).all()
    entregados = usados(db, [b.id for b, _ in filas])
    return [(b, org, b.cupos - entregados.get(b.id, 0)) for b, org in filas if b.cupos > entregados.get(b.id, 0)]


def nombres_unicos(beneficios: list[tuple[Beneficio, str | None, int]]) -> dict[UUID, str]:
    """Nombre para mostrar. Si dos empresas llamaron igual a su beneficio, se agrega quién lo da."""
    veces = defaultdict(int)
    for b, _, _ in beneficios:
        veces[b.nombre.lower()] += 1
    nombres = {}
    for b, org, _ in beneficios:
        nombres[b.id] = b.nombre if veces[b.nombre.lower()] == 1 else f"{b.nombre} ({org or 'Heroica Verde'})"
    return nombres


# ---- Recicladores --------------------------------------------------------------
def progreso_recicladores(
    db: Session, reciclador_ids: list[UUID], beneficios: list[Beneficio]
) -> dict[tuple[UUID, UUID], float]:
    """Kilos que lleva cada persona hacia cada beneficio: {(reciclador, beneficio): kg}."""
    if not reciclador_ids or not beneficios:
        return {}
    entregas = db.execute(
        select(Entrega.reciclador_id, Entrega.zona_id, Entrega.creado_en, func.sum(EntregaLinea.kg))
        .join(EntregaLinea, EntregaLinea.entrega_id == Entrega.id)
        .where(Entrega.reciclador_id.in_(reciclador_ids), EntregaLinea.aceptado)
        .group_by(Entrega.id)
    ).all()
    consumido = {
        (r, b): kg for r, b, kg in db.execute(
            select(BeneficioEntrega.reciclador_id, BeneficioEntrega.beneficio_id,
                   func.sum(BeneficioEntrega.kg_consumidos))
            .where(BeneficioEntrega.reciclador_id.in_(reciclador_ids))
            .group_by(BeneficioEntrega.reciclador_id, BeneficioEntrega.beneficio_id)
        ).all()
    }
    progreso: dict[tuple[UUID, UUID], Decimal] = defaultdict(Decimal)
    for b in beneficios:
        desde: date = dia_local(b.creado_en)
        for reciclador_id, zona_id, creado_en, kg in entregas:
            if dia_local(creado_en) >= desde and (b.zona_id is None or b.zona_id == zona_id):
                progreso[(reciclador_id, b.id)] += kg
    return {
        (r, b.id): num(max(Decimal(0), progreso[(r, b.id)] - consumido.get((r, b.id), 0)))
        for r in reciclador_ids for b in beneficios
    }


def esperan_saco(db: Session, reciclador_ids: list[UUID]) -> set[tuple[UUID, UUID]]:
    """(reciclador, beneficio) que ya se entregó con el último saco: hay que esperar al siguiente.

    Un saco muy pesado no da dos veces el mismo beneficio. Los kilos que sobran no se pierden:
    siguen contando cuando la persona traiga otro saco.
    """
    if not reciclador_ids:
        return set()
    ultimo_saco = dict(db.execute(
        select(Entrega.reciclador_id, func.max(Entrega.creado_en))
        .where(Entrega.reciclador_id.in_(reciclador_ids)).group_by(Entrega.reciclador_id)).all())
    return {
        (r, b) for r, b, cuando in db.execute(
            select(BeneficioEntrega.reciclador_id, BeneficioEntrega.beneficio_id, func.max(BeneficioEntrega.creado_en))
            .where(BeneficioEntrega.reciclador_id.in_(reciclador_ids))
            .group_by(BeneficioEntrega.reciclador_id, BeneficioEntrega.beneficio_id))
        if r not in ultimo_saco or cuando >= ultimo_saco[r]
    }


def entregar_a_reciclador(db: Session, beneficio_id: UUID, reciclador: Reciclador, operador: Usuario) -> Beneficio:
    """El operador del acopio entrega un beneficio que la persona ya se ganó."""
    # with_for_update: dos acopios no entregan el último cupo a la vez
    beneficio = db.scalar(select(Beneficio).where(Beneficio.id == beneficio_id).with_for_update())
    if beneficio is None or beneficio.destinatario != DestinatarioBeneficio.reciclador:
        raise no_existe("Ese beneficio no existe.")
    if beneficio.estado != EstadoBeneficio.activo or beneficio.vigente_hasta < hoy():
        raise conflicto("Ese beneficio ya no está disponible.")
    if usados(db, [beneficio.id]).get(beneficio.id, 0) >= beneficio.cupos:
        raise conflicto("Ya no quedan cupos de ese beneficio.")
    # Bloquea la ficha: dos clics seguidos no entregan el beneficio dos veces
    db.scalar(select(Reciclador.id).where(Reciclador.id == reciclador.id).with_for_update())
    if (reciclador.id, beneficio.id) in esperan_saco(db, [reciclador.id]):
        raise conflicto(f"{reciclador.nombre} ya recibió {beneficio.nombre} con su último saco. Podrá ganarlo otra vez con el siguiente.")
    lleva = progreso_recicladores(db, [reciclador.id], [beneficio])[(reciclador.id, beneficio.id)]
    if lleva < beneficio.kg_requeridos:
        falta = num(beneficio.kg_requeridos - Decimal(str(lleva)))
        raise conflicto(f"A {reciclador.nombre} le faltan {falta} kg para ganar {beneficio.nombre}.")
    db.add(BeneficioEntrega(beneficio_id=beneficio.id, reciclador_id=reciclador.id,
                            kg_consumidos=beneficio.kg_requeridos, entregado_por=operador.id))
    db.flush()
    return beneficio


# ---- Comunidad -----------------------------------------------------------------
def _reportes_verificados(db: Session, usuario: Usuario) -> int:
    return db.scalar(
        select(func.count()).where(Reporte.usuario_id == usuario.id, Reporte.fuente == FuenteReporte.comunidad,
                                   Reporte.estado.in_(VERIFICADOS))
    ) or 0


def _canjes(db: Session, usuario: Usuario) -> list[tuple[BeneficioEntrega, Beneficio]]:
    return db.execute(
        select(BeneficioEntrega, Beneficio).join(Beneficio, Beneficio.id == BeneficioEntrega.beneficio_id)
        .where(BeneficioEntrega.usuario_id == usuario.id).order_by(BeneficioEntrega.creado_en.desc())
    ).all()


def codigo_canje(canje: BeneficioEntrega) -> str:
    """Código que la persona muestra para reclamar su premio."""
    return f"CNJ-{str(canje.id)[:6].upper()}"


def de_comunidad(db: Session, usuario: Usuario) -> dict:
    """Pantalla Comunidad · Beneficios: puntos, premios disponibles y premios ya canjeados."""
    verificados = _reportes_verificados(db, usuario)
    canjes = _canjes(db, usuario)
    gastados = sum(b.reportes_requeridos or 0 for _, b in canjes)
    saldo = max(0, verificados - gastados)
    premios = vigentes(db, DestinatarioBeneficio.comunidad)
    premios.sort(key=lambda p: (p[0].reportes_requeridos, p[0].nombre))
    siguiente = next((b for b, _, _ in premios if b.reportes_requeridos > saldo), None)
    return {
        "verificados": verificados,
        "canjeados": gastados,
        "saldo": saldo,
        "siguiente": {
            "nombre": siguiente.nombre,
            "reportes_requeridos": siguiente.reportes_requeridos,
            "faltan": siguiente.reportes_requeridos - saldo,
        } if siguiente else None,
        "premios": [
            {
                "id": b.id, "nombre": b.nombre, "descripcion": b.descripcion, "imagen": b.imagen_ruta,
                "tipo": b.tipo.value, "patrocinador": org or "Heroica Verde",
                "reportes_requeridos": b.reportes_requeridos, "cupos_disponibles": cupos,
                "vigente_hasta": b.vigente_hasta,
                "alcanza": saldo >= b.reportes_requeridos,
                "faltan": max(0, b.reportes_requeridos - saldo),
            }
            for b, org, cupos in premios
        ],
        "canjes": [
            {"id": c.id, "codigo": codigo_canje(c), "nombre": b.nombre, "imagen": b.imagen_ruta,
             "reportes": b.reportes_requeridos, "entregado": c.entregado_por is not None, "creado_en": c.creado_en}
            for c, b in canjes
        ],
    }


def canjear(db: Session, usuario: Usuario, beneficio_id: UUID) -> dict:
    """Convierte reportes verificados en un premio. Devuelve el código para reclamarlo."""
    beneficio = db.scalar(select(Beneficio).where(Beneficio.id == beneficio_id).with_for_update())
    if beneficio is None or beneficio.destinatario != DestinatarioBeneficio.comunidad:
        raise no_existe("Ese premio no existe.")
    if beneficio.estado != EstadoBeneficio.activo or beneficio.vigente_hasta < hoy():
        raise conflicto("Ese premio ya no está disponible.")
    if usados(db, [beneficio.id]).get(beneficio.id, 0) >= beneficio.cupos:
        raise conflicto("Ya no quedan cupos de ese premio.")
    # Bloquea la fila del usuario: dos canjes al tiempo no gastan los mismos reportes
    db.scalar(select(Usuario.id).where(Usuario.id == usuario.id).with_for_update())
    saldo = _reportes_verificados(db, usuario) - sum(b.reportes_requeridos or 0 for _, b in _canjes(db, usuario))
    if saldo < beneficio.reportes_requeridos:
        faltan = beneficio.reportes_requeridos - saldo
        raise conflicto(f"Te {'falta 1 reporte verificado' if faltan == 1 else f'faltan {faltan} reportes verificados'}"
                        f" para {beneficio.nombre}.")
    canje = BeneficioEntrega(beneficio_id=beneficio.id, usuario_id=usuario.id, kg_consumidos=0)
    db.add(canje)
    db.flush()
    db.refresh(canje)
    return {"codigo": codigo_canje(canje), "nombre": beneficio.nombre, "creado_en": canje.creado_en or ahora()}


def validar_fecha(vigente_hasta: date) -> None:
    if vigente_hasta < hoy():
        raise invalido("La fecha ya pasó. Elige una desde hoy.")
