"""Impacto: dinero pagado, kilos reciclados y huella de carbono evitada.

Una sola fuente para el panel del centro, el del reciclador y las páginas públicas, así las cifras
siempre coinciden. Solo cuenta el material ACEPTADO y pesado en un centro.

Huella de carbono: factores de reciclaje del modelo WARM v15 de la EPA (toneladas de CO2e por
tonelada corta): PET -1,04 · HDPE -0,76 · PP -0,79 · mezcla (40 % HDPE, 60 % PET). Se pasan a
kg por kg dividiendo entre 0,907185. WARM no publica factor de reciclaje para el plástico
flexible (LDPE/LLDPE), así que ese material no suma huella: es preferible quedarse corto que inventar.
Es una estimación hecha con datos de Estados Unidos, no una medición certificada.
"""

from collections import defaultdict
from decimal import Decimal
from uuid import UUID

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.models import CodigoQR, Entrega, EntregaLinea, Reciclador
from app.services.comun import dia_local, hoy, num

_TONELADA_CORTA = 0.907185
CO2_POR_KG = {
    "PET": 1.04 / _TONELADA_CORTA,
    "HDPE": 0.76 / _TONELADA_CORTA,
    "PP": 0.79 / _TONELADA_CORTA,
    "Mixto": (0.4 * 0.76 + 0.6 * 1.04) / _TONELADA_CORTA,
    "Flexible": 0.0,
}
METODO = ("Estimación con los factores de reciclaje del modelo WARM v15 de la EPA. "
          "El plástico flexible no suma porque el modelo no publica su factor.")
MESES = ["Ene", "Feb", "Mar", "Abr", "May", "Jun", "Jul", "Ago", "Sep", "Oct", "Nov", "Dic"]


def co2(material: str, kg) -> float:
    return CO2_POR_KG[material] * float(kg)


def ultimos_meses(cuantos: int = 6) -> list[tuple[int, int]]:
    h = hoy()
    total = h.year * 12 + h.month - 1
    return [((total - n) // 12, (total - n) % 12 + 1) for n in range(cuantos - 1, -1, -1)]


def resumen(db: Session, *, acopio_id: UUID | None = None, reciclador_id: UUID | None = None) -> dict:
    """Totales, por mes y por material de un centro o de una persona."""
    filtro = [Entrega.acopio_id == acopio_id] if acopio_id else [Entrega.reciclador_id == reciclador_id]
    meses = {m: {"kg": Decimal(0), "pagado": 0, "co2": 0.0} for m in ultimos_meses()}

    pagado = entregas = 0
    personas = set()
    for creado_en, total, persona in db.execute(
        select(Entrega.creado_en, Entrega.total_pagado, Entrega.reciclador_id).where(*filtro)
    ):
        pagado += total
        entregas += 1
        personas.add(persona)
        dia = dia_local(creado_en)
        if (dia.year, dia.month) in meses:
            meses[(dia.year, dia.month)]["pagado"] += total

    por_material: dict[str, Decimal] = defaultdict(Decimal)
    for creado_en, material, kg in db.execute(
        select(Entrega.creado_en, EntregaLinea.material, EntregaLinea.kg)
        .join(EntregaLinea, EntregaLinea.entrega_id == Entrega.id).where(*filtro, EntregaLinea.aceptado)
    ):
        por_material[material.value] += kg
        dia = dia_local(creado_en)
        if (dia.year, dia.month) in meses:
            mes = meses[(dia.year, dia.month)]
            mes["kg"] += kg
            mes["co2"] += co2(material.value, kg)

    kg = sum(por_material.values(), Decimal(0))
    return {
        "pagado": pagado,
        "kg": num(kg),
        "toneladas": round(float(kg) / 1000, 3),
        "co2_kg": round(sum(co2(m, k) for m, k in por_material.items()), 1),
        "entregas": entregas,
        "recicladores": len(personas),
        "precio_promedio_kg": round(pagado / float(kg)) if kg else 0,
        "por_mes": [{"mes": MESES[m - 1], "anio": a, "kg": num(v["kg"]), "pagado": v["pagado"],
                     "co2_kg": round(v["co2"], 1)} for (a, m), v in meses.items()],
        "por_material": [{"material": m, "kg": num(k), "co2_kg": round(co2(m, k), 1)}
                         for m, k in sorted(por_material.items(), key=lambda x: -x[1])],
        "metodo_co2": METODO,
    }


def por_reciclador(db: Session, acopio_id: UUID) -> list[dict]:
    """Cuánto entregó y cuánto recibió cada persona en este centro."""
    personas: dict[UUID, dict] = {}
    for r_id, nombre, carnet, pagado, n in db.execute(
        select(Reciclador.id, Reciclador.nombre, CodigoQR.codigo, func.sum(Entrega.total_pagado), func.count(Entrega.id))
        .join(Entrega, Entrega.reciclador_id == Reciclador.id)
        .outerjoin(CodigoQR, CodigoQR.id == Reciclador.carnet_id)
        .where(Entrega.acopio_id == acopio_id).group_by(Reciclador.id, CodigoQR.codigo)
    ):
        personas[r_id] = {"id": r_id, "nombre": nombre, "carnet": carnet, "pagado": int(pagado), "entregas": n,
                          "kg": Decimal(0), "co2_kg": 0.0}
    for r_id, material, kg in db.execute(
        select(Entrega.reciclador_id, EntregaLinea.material, func.sum(EntregaLinea.kg))
        .join(EntregaLinea, EntregaLinea.entrega_id == Entrega.id)
        .where(Entrega.acopio_id == acopio_id, EntregaLinea.aceptado)
        .group_by(Entrega.reciclador_id, EntregaLinea.material)
    ):
        personas[r_id]["kg"] += kg
        personas[r_id]["co2_kg"] += co2(material.value, kg)
    lista = [{**p, "kg": num(p["kg"]), "co2_kg": round(p["co2_kg"], 1)} for p in personas.values()]
    return sorted(lista, key=lambda p: -p["pagado"])
