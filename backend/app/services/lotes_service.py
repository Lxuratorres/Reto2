"""Lotes, pedidos y trazabilidad: del inventario del acopio a la planta de la transformadora.

Camino de un lote (cada paso deja un evento en el historial público del QR):
  recolectado -> verificado -> publicado -> reservado -> vendido -> entregado

Camino de un pedido:
  enviado -> en_preparacion -> reservado (hay lote apartado) -> vendido (va en camino) -> entregado
"""

from collections import defaultdict
from datetime import timedelta
from decimal import Decimal
from uuid import UUID

from sqlalchemy import func, select, text
from sqlalchemy.orm import Session

from app.models import (
    Entrega,
    EntregaLinea,
    Lote,
    LoteEvento,
    LoteLinea,
    Organizacion,
    Pedido,
    PublicacionMaterial,
    Usuario,
    Zona,
)
from app.models.enums import EstadoLote, EstadoPedido, Grado, Material
from app.schemas.operacion import PedidoCrear, RecepcionPlanta
from app.services.comun import ORIGEN_ETIQUETA, ahora, conflicto, dia_local, hoy, invalido, no_existe, num

MESES = ["Ene", "Feb", "Mar", "Abr", "May", "Jun", "Jul", "Ago", "Sep", "Oct", "Nov", "Dic"]
COSTA = ("playa", "cano_canal")
DIAS_ENTREGA = 7   # fecha con la que nace el pedido cuando se reserva un lote ya armado


def _evento(db: Session, lote: Lote, estado: EstadoLote, lugar: str, actor: str, usuario: Usuario | None,
            creado_en=None) -> None:
    evento = LoteEvento(lote_id=lote.id, estado=estado, lugar=lugar, actor=actor,
                        usuario_id=usuario.id if usuario else None)
    if creado_en is not None:
        evento.creado_en = creado_en
    db.add(evento)


def _unir(nombres: list[str]) -> str:
    nombres = list(dict.fromkeys(nombres))
    if len(nombres) <= 2:
        return " y ".join(nombres)
    return f"{nombres[0]}, {nombres[1]} y {len(nombres) - 2} más"


def origenes(db: Session, lote_ids: list[UUID]) -> dict[UUID, list[dict]]:
    """De dónde salió el material de cada lote: lugar, tipo de origen y kilos."""
    if not lote_ids:
        return {}
    filas = db.execute(
        select(LoteLinea.lote_id, Entrega.origen, Zona.nombre, Organizacion.nombre, func.sum(LoteLinea.kg),
               func.count(func.distinct(Entrega.reciclador_id)), func.min(Entrega.creado_en))
        .join(EntregaLinea, EntregaLinea.id == LoteLinea.entrega_linea_id)
        .join(Entrega, Entrega.id == EntregaLinea.entrega_id)
        .outerjoin(Zona, Zona.id == Entrega.zona_id)
        .outerjoin(PublicacionMaterial, PublicacionMaterial.id == Entrega.publicacion_id)
        .outerjoin(Organizacion, Organizacion.id == PublicacionMaterial.organizacion_id)
        .where(LoteLinea.lote_id.in_(lote_ids))
        .group_by(LoteLinea.lote_id, Entrega.origen, Zona.nombre, Organizacion.nombre)
        .order_by(func.sum(LoteLinea.kg).desc())
    ).all()
    resultado: dict[UUID, list[dict]] = defaultdict(list)
    for lote_id, origen, zona, empresa, kg, recicladores, desde in filas:
        resultado[lote_id].append({
            "lugar": zona or empresa or ORIGEN_ETIQUETA[origen.value], "origen": origen.value,
            "tipo": ORIGEN_ETIQUETA[origen.value], "kg": num(kg), "recicladores": recicladores, "desde": desde,
        })
    return resultado


def lugar_de(origen: list[dict]) -> str:
    return _unir([o["lugar"] for o in origen]) or "Cartagena"


# ---- Acopio: armar lote y despachar ---------------------------------------------
def crear_lote(db: Session, usuario: Usuario, *, material: Material, grado: Grado, pedido_id: UUID | None) -> Lote:
    """Saca material verificado del inventario y lo vuelve un lote.

    Sin pedido, el lote se lleva todo el inventario de esa línea y queda publicado.
    Con pedido, toma los kilos pedidos y queda reservado para esa transformadora.
    """
    acopio = usuario.organizacion
    # Un lote a la vez: dos operadores no reparten los mismos kilos
    db.execute(text("select pg_advisory_xact_lock(hashtext('lotes'))"))

    pedido = None
    if pedido_id is not None:
        pedido = db.scalar(select(Pedido).where(Pedido.id == pedido_id).with_for_update())
        if pedido is None:
            raise no_existe("Ese pedido no existe.")
        if pedido.estado not in (EstadoPedido.enviado, EstadoPedido.en_preparacion) \
                or pedido.acopio_id not in (None, acopio.id):
            raise conflicto("Ese pedido ya fue atendido.")
        material, grado = pedido.material, pedido.grado

    asignado = (
        select(LoteLinea.entrega_linea_id, func.sum(LoteLinea.kg).label("kg"))
        .group_by(LoteLinea.entrega_linea_id).subquery()
    )
    libre = EntregaLinea.kg - func.coalesce(asignado.c.kg, 0)
    disponibles = db.execute(
        select(EntregaLinea.id, libre, Entrega.creado_en)
        .join(Entrega, Entrega.id == EntregaLinea.entrega_id)
        .outerjoin(asignado, asignado.c.entrega_linea_id == EntregaLinea.id)
        .where(Entrega.acopio_id == acopio.id, EntregaLinea.aceptado, EntregaLinea.material == material,
               Entrega.grado == grado, libre > 0)
        .order_by(Entrega.creado_en)      # primero lo que lleva más tiempo en bodega
    ).all()
    hay = sum((kg for _, kg, _ in disponibles), Decimal(0))
    if hay <= 0:
        raise conflicto(f"No hay {material.value}, Grado {grado.value} en el inventario.")
    meta = pedido.kg if pedido else hay
    if hay < meta:
        raise conflicto(f"Faltan {num(meta - hay)} kg de {material.value}, Grado {grado.value} para ese pedido.")

    lote = Lote(acopio_id=acopio.id, material=material, grado=grado, kg=meta, creado_por=usuario.id,
                estado=EstadoLote.reservado if pedido else EstadoLote.publicado, pedido_id=pedido_id)
    db.add(lote)
    db.flush()
    falta, primera = meta, None
    for linea_id, kg, creado_en in disponibles:
        if falta <= 0:
            break
        toma = min(kg, falta)
        db.add(LoteLinea(lote_id=lote.id, entrega_linea_id=linea_id, kg=toma))
        falta -= toma
        primera = primera or creado_en
    db.flush()

    lugar = lugar_de(origenes(db, [lote.id]).get(lote.id, []))
    _evento(db, lote, EstadoLote.recolectado, lugar, "Recicladores de oficio", None, creado_en=primera)
    _evento(db, lote, EstadoLote.verificado, acopio.nombre, "Pesado y clasificado en el acopio", usuario)
    if pedido is None:
        _evento(db, lote, EstadoLote.publicado, acopio.nombre, "Disponible para transformadoras", usuario)
    else:
        transformadora = db.get(Organizacion, pedido.transformadora_id)
        pedido.estado, pedido.acopio_id = EstadoPedido.reservado, acopio.id
        _evento(db, lote, EstadoLote.reservado, acopio.nombre, f"Apartado para {transformadora.nombre}", usuario)
    db.flush()
    db.refresh(lote)
    return lote


def preparar_pedido(db: Session, usuario: Usuario, pedido_id: UUID) -> Pedido:
    """El acopio avisa que ya está reuniendo el material de un pedido."""
    pedido = db.scalar(select(Pedido).where(Pedido.id == pedido_id).with_for_update())
    if pedido is None:
        raise no_existe("Ese pedido no existe.")
    if pedido.estado != EstadoPedido.enviado or pedido.acopio_id not in (None, usuario.organizacion_id):
        raise conflicto("Ese pedido ya está en preparación o fue atendido.")
    pedido.estado, pedido.acopio_id = EstadoPedido.en_preparacion, usuario.organizacion_id
    db.flush()
    return pedido


def despachar_lote(db: Session, usuario: Usuario, lote_id: UUID) -> Lote:
    """El lote reservado sale del acopio hacia la planta: queda vendido."""
    lote = db.scalar(select(Lote).where(Lote.id == lote_id, Lote.acopio_id == usuario.organizacion_id)
                     .with_for_update())
    if lote is None:
        raise no_existe("Ese lote no existe.")
    if lote.estado != EstadoLote.reservado or lote.pedido_id is None:
        raise conflicto("Solo se despachan los lotes reservados.")
    pedido = db.get(Pedido, lote.pedido_id)
    transformadora = db.get(Organizacion, pedido.transformadora_id)
    lote.estado, pedido.estado = EstadoLote.vendido, EstadoPedido.vendido
    _evento(db, lote, EstadoLote.vendido, f"En camino a {transformadora.nombre}",
            f"Despachado por {usuario.organizacion.nombre}", usuario)
    db.flush()
    return lote


# ---- Transformadora -------------------------------------------------------------
def crear_pedido(db: Session, usuario: Usuario, datos: PedidoCrear) -> Pedido:
    if datos.fecha < hoy():
        raise invalido("La fecha ya pasó. Elige una desde hoy.")
    pedido = Pedido(transformadora_id=usuario.organizacion_id, material=datos.material, grado=datos.grado,
                    kg=datos.kg, fecha_deseada=datos.fecha, creado_por=usuario.id)
    db.add(pedido)
    db.flush()
    db.refresh(pedido)
    return pedido


def reservar_lote(db: Session, usuario: Usuario, lote_id: UUID) -> Pedido:
    """Aparta un lote publicado completo y crea el pedido correspondiente."""
    lote = db.scalar(select(Lote).where(Lote.id == lote_id).with_for_update())
    if lote is None:
        raise no_existe("Ese lote no existe.")
    if lote.estado != EstadoLote.publicado:
        raise conflicto("Ese lote ya fue reservado por otra empresa.")
    pedido = Pedido(
        transformadora_id=usuario.organizacion_id, acopio_id=lote.acopio_id, material=lote.material,
        grado=lote.grado, kg=lote.kg, fecha_deseada=hoy() + timedelta(days=DIAS_ENTREGA),
        estado=EstadoPedido.reservado, creado_por=usuario.id,
    )
    db.add(pedido)
    db.flush()
    lote.estado, lote.pedido_id = EstadoLote.reservado, pedido.id
    acopio = db.get(Organizacion, lote.acopio_id)
    _evento(db, lote, EstadoLote.reservado, acopio.nombre, f"Apartado para {usuario.organizacion.nombre}", usuario)
    db.flush()
    db.refresh(pedido)
    return pedido


def recibir_en_planta(db: Session, usuario: Usuario, pedido_id: UUID, datos: RecepcionPlanta) -> Pedido:
    """La transformadora pesa lo que llegó y dice cuánto sirvió."""
    pedido = db.scalar(
        select(Pedido).where(Pedido.id == pedido_id, Pedido.transformadora_id == usuario.organizacion_id)
        .with_for_update()
    )
    if pedido is None:
        raise no_existe("Ese pedido no existe.")
    if pedido.estado != EstadoPedido.vendido:
        raise conflicto("Ese pedido todavía no va en camino o ya fue recibido.")
    pedido.kg_recibidos, pedido.kg_aceptados_planta = datos.kg_recibidos, datos.kg_aceptados
    pedido.estado, pedido.recibido_en = EstadoPedido.entregado, ahora()
    lote = db.scalar(select(Lote).where(Lote.pedido_id == pedido.id).with_for_update())
    if lote is not None:
        lote.estado = EstadoLote.entregado
        _evento(db, lote, EstadoLote.entregado, usuario.organizacion.nombre,
                f"Recibido en planta: {num(datos.kg_aceptados)} kg aceptados", usuario)
    db.flush()
    return pedido


def panel_transformadora(db: Session, usuario: Usuario) -> dict:
    org_id = usuario.organizacion_id
    publicados = db.execute(
        select(Lote, Organizacion.nombre).join(Organizacion, Organizacion.id == Lote.acopio_id)
        .where(Lote.estado == EstadoLote.publicado).order_by(Lote.creado_en.desc())
    ).all()
    pedidos = db.execute(
        select(Pedido, Lote).outerjoin(Lote, Lote.pedido_id == Pedido.id)
        .where(Pedido.transformadora_id == org_id, Pedido.estado != EstadoPedido.cancelado)
        .order_by(Pedido.creado_en.desc())
    ).all()
    origen = origenes(db, [lote.id for lote, _ in publicados] + [lote.id for _, lote in pedidos if lote])

    # Compras por mes (últimos 6) y de dónde salió lo comprado este mes
    hoy_ = hoy()
    meses = []
    for atras in range(5, -1, -1):
        mes = (hoy_.month - 1 - atras) % 12
        anio = hoy_.year + (hoy_.month - 1 - atras) // 12
        meses.append((anio, mes + 1))
    por_mes = {m: Decimal(0) for m in meses}
    por_origen: dict[str, Decimal] = defaultdict(Decimal)
    entregados = a_tiempo = 0
    dias = []
    for pedido, lote in pedidos:
        if pedido.estado != EstadoPedido.entregado or pedido.recibido_en is None:
            continue
        llegada = dia_local(pedido.recibido_en)
        entregados += 1
        a_tiempo += llegada <= pedido.fecha_deseada
        dias.append((llegada - dia_local(pedido.creado_en)).days)
        clave = (llegada.year, llegada.month)
        if clave in por_mes:
            por_mes[clave] += pedido.kg
        if clave == (hoy_.year, hoy_.month) and lote is not None:
            for o in origen.get(lote.id, []):
                por_origen[o["origen"]] += Decimal(str(o["kg"]))

    return {
        "empresa": usuario.organizacion.nombre if usuario.organizacion else "",
        "lotes": [
            {"id": lote.id, "codigo": lote.codigo, "material": lote.material.value, "grado": lote.grado.value,
             "kg": num(lote.kg), "origen": lugar_de(origen.get(lote.id, [])), "acopio": acopio,
             "destino_recomendado": lote.destino_recomendado}
            for lote, acopio in publicados
        ],
        "pedidos": [
            {"id": p.id, "codigo": p.codigo, "material": p.material.value, "grado": p.grado.value,
             "kg": num(p.kg), "estado": p.estado.value, "fecha": p.fecha_deseada,
             "origen": lugar_de(origen[lote.id]) if lote is not None and origen.get(lote.id) else None,
             "lote": lote.codigo if lote is not None else None,
             "kg_recibidos": num(p.kg_recibidos), "kg_aceptados": num(p.kg_aceptados_planta)}
            for p, lote in pedidos
        ],
        "meses": [[MESES[m - 1], num(por_mes[(a, m)])] for a, m in meses],
        "origenes": sorted(([ORIGEN_ETIQUETA[o], num(kg)] for o, kg in por_origen.items()), key=lambda x: -x[1]),
        "kg_costa": num(sum((kg for o, kg in por_origen.items() if o in COSTA), Decimal(0))),
        "entregas": {
            "total": entregados, "a_tiempo": a_tiempo,
            "dias": round(sum(dias) / len(dias)) if dias else None,
        },
    }


# ---- Historial público del QR ---------------------------------------------------
def historial(db: Session, codigo: str) -> dict:
    """Lo que ve cualquiera que lea el QR del lote. No muestra nombres de personas."""
    lote = db.scalar(select(Lote).where(Lote.codigo == codigo.strip().upper()))
    if lote is None:
        raise no_existe("Ese lote no existe.")
    origen = origenes(db, [lote.id]).get(lote.id, [])
    acopio = db.get(Organizacion, lote.acopio_id)
    return {
        "codigo": lote.codigo, "material": lote.material.value, "grado": lote.grado.value, "kg": num(lote.kg),
        "estado": lote.estado.value, "destino_recomendado": lote.destino_recomendado, "acopio": acopio.nombre,
        "recicladores": sum(o["recicladores"] for o in origen),
        "origenes": [{"lugar": o["lugar"], "tipo": o["tipo"], "kg": o["kg"]} for o in origen],
        "eventos": [
            {"estado": e.estado.value, "lugar": e.lugar, "actor": e.actor, "fecha": e.creado_en}
            for e in sorted(lote.eventos, key=lambda e: (e.creado_en, e.id))
        ],
    }
