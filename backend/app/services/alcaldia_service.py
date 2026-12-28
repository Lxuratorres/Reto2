"""Alcaldía: indicadores de solo lectura de todo el programa.

Nada aquí cambia datos. Las cifras salen de la operación real: lo que el acopio recibe, lo que
las empresas aportan, lo que compran las transformadoras y lo que reporta la comunidad.
"""

from collections import defaultdict
from datetime import timedelta
from decimal import Decimal

from sqlalchemy import func, select, text
from sqlalchemy.orm import Session

from app.models import (
    Beneficio,
    BeneficioEntrega,
    Entrega,
    EntregaLinea,
    Organizacion,
    Pedido,
    PublicacionMaterial,
    Reciclador,
    Reporte,
    RetoGrupo,
    Zona,
    ZonaNivel,
)
from app.models.enums import EstadoPedido, EstadoPublicacion, EstadoReporte, FuenteReporte, TipoOrganizacion
from app.services.comun import ORIGEN_ETIQUETA, ahora, dia_local, hoy, num

SEMANAS = 6
NIVEL_CRITICO = 4
TIPO_BENEFICIO = {
    "alimentacion": "Alimentación", "dinero": "Dinero", "bono": "Bono", "ropa": "Ropa",
    "conectividad": "Conectividad", "datos_moviles": "Datos móviles", "salud": "Salud", "otro": "Otro",
}
TIPO_EMPRESA = {"hotel": "Hotel", "comercio": "Comercio", "otro": "Empresa aliada"}


def dias_para_bajar(db: Session) -> int | None:
    """Días que tarda, en promedio, una zona de nivel 4 o 5 en bajar a 3 o menos."""
    tramos = []
    desde: dict = {}
    for zona_id, nivel, creado_en in db.execute(
        select(ZonaNivel.zona_id, ZonaNivel.nivel, ZonaNivel.creado_en).order_by(ZonaNivel.zona_id, ZonaNivel.creado_en)
    ):
        if nivel >= NIVEL_CRITICO:
            desde.setdefault(zona_id, creado_en)
        elif zona_id in desde:
            tramos.append((creado_en - desde.pop(zona_id)).total_seconds() / 86400)
    return max(1, round(sum(tramos) / len(tramos))) if tramos else None


def panel(db: Session) -> dict:
    # Material recuperado: kilos aceptados en los acopios, por semana y por origen
    lunes = hoy() - timedelta(days=hoy().weekday())
    semanas = [lunes - timedelta(weeks=n) for n in range(SEMANAS - 1, -1, -1)]
    por_semana = {s: Decimal(0) for s in semanas}
    por_origen: dict[str, Decimal] = defaultdict(Decimal)
    total_kg = Decimal(0)
    for creado_en, origen, kg in db.execute(
        select(Entrega.creado_en, Entrega.origen, func.sum(EntregaLinea.kg))
        .join(EntregaLinea, EntregaLinea.entrega_id == Entrega.id)
        .where(EntregaLinea.aceptado).group_by(Entrega.id)
    ):
        total_kg += kg
        por_origen[origen.value] += kg
        dia = dia_local(creado_en)
        semana = dia - timedelta(days=dia.weekday())
        if semana in por_semana:
            por_semana[semana] += kg

    pagado = db.scalar(select(func.coalesce(func.sum(Entrega.total_pagado), 0))) or 0
    en_grupos = db.scalar(select(func.count()).where(Reciclador.activo, Reciclador.grupo_id.is_not(None))) or 0
    solos = db.scalar(select(func.count()).where(Reciclador.activo, Reciclador.grupo_id.is_(None))) or 0

    # Empresas vinculadas y lo que ha movido cada una
    entregado = dict(db.execute(
        select(PublicacionMaterial.organizacion_id, func.coalesce(func.sum(PublicacionMaterial.kg_verificados), 0))
        .where(PublicacionMaterial.estado == EstadoPublicacion.recogido)
        .group_by(PublicacionMaterial.organizacion_id)
    ).all())
    comprado = dict(db.execute(
        select(Pedido.transformadora_id, func.coalesce(func.sum(Pedido.kg_aceptados_planta), 0))
        .where(Pedido.estado == EstadoPedido.entregado).group_by(Pedido.transformadora_id)
    ).all())
    zonas_nombre = dict(db.execute(select(Zona.id, Zona.nombre)).all())
    empresas = []
    for org in db.scalars(
        select(Organizacion).where(
            Organizacion.activa,
            Organizacion.tipo.in_((TipoOrganizacion.empresa_aliada, TipoOrganizacion.transformadora)),
        ).order_by(Organizacion.nombre)
    ):
        es_transformadora = org.tipo == TipoOrganizacion.transformadora
        empresas.append({
            "nombre": org.nombre,
            "tipo": "Transformadora" if es_transformadora else TIPO_EMPRESA[org.categoria.value if org.categoria else "otro"],
            "zona": "Toda Cartagena" if es_transformadora else zonas_nombre.get(org.zona_id) or org.direccion or "Cartagena",
            "aporte": "Compra material" if es_transformadora else "Entrega material y patrocina",
            "kg": num((comprado if es_transformadora else entregado).get(org.id, 0)),
        })
    empresas.sort(key=lambda e: -e["kg"])

    beneficios = db.execute(
        select(Beneficio.tipo, func.count()).join(BeneficioEntrega, BeneficioEntrega.beneficio_id == Beneficio.id)
        .group_by(Beneficio.tipo).order_by(func.count().desc())
    ).all()

    conteo = dict(db.execute(
        select(Reporte.estado, func.count()).where(Reporte.fuente == FuenteReporte.comunidad).group_by(Reporte.estado)
    ).all())
    validos = conteo.get(EstadoReporte.en_recoleccion, 0) + conteo.get(EstadoReporte.limpio, 0)
    rechazados = conteo.get(EstadoReporte.rechazado, 0)
    pendientes = conteo.get(EstadoReporte.en_revision, 0)

    zonas = db.execute(text("select * from v_zonas_publicas order by nivel_actual desc nulls last, nombre")).mappings()
    return {
        "kg": num(total_kg),
        "pagado": int(pagado),
        "recicladores": {"solos": solos, "en_grupos": en_grupos},
        "dias_para_bajar": dias_para_bajar(db),
        "metas_cumplidas": db.scalar(select(func.count()).where(RetoGrupo.cumplido_en.is_not(None))) or 0,
        "semanas": [[f"{s.day}/{s.month}", num(kg)] for s, kg in por_semana.items()],
        "origenes": [
            [ORIGEN_ETIQUETA[o], round(100 * float(kg / total_kg), 1)]
            for o, kg in sorted(por_origen.items(), key=lambda x: -x[1])
        ] if total_kg > 0 else [],
        "beneficios": [[TIPO_BENEFICIO[t.value], n] for t, n in beneficios],
        "empresas": empresas,
        "zonas": [
            {"id": z["id"], "nombre": z["nombre"], "tipo": z["tipo"], "nivel": z["nivel_actual"],
             "kg_linea_base": num(z["kg_linea_base"]), "kg_actuales": num(z["kg_actuales"]),
             "reportes_7_dias": z["reportes_7_dias"]}
            for z in zonas
        ],
        "reportes": {"recibidos": validos + rechazados + pendientes, "validos": validos,
                     "rechazados": rechazados, "pendientes": pendientes},
        "actualizado_en": ahora(),
    }
