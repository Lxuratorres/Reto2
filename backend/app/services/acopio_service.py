"""Operación del centro de acopio: recicladores, grupos, sacos, recepción de material y cartelera.

Flujo de un saco:
  entregar saco (carnet + destino + saco)  ->  la persona sale a recolectar
  recibir material (saco + origen + pesos)  ->  pago, bono de zona, avance de beneficios y retos,
                                               el material queda en inventario para armar lotes
"""

from collections import defaultdict
from datetime import timedelta
from decimal import Decimal
from uuid import UUID

from sqlalchemy import func, or_, select, text
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.models import (
    AcopioBono,
    AcopioPrecio,
    CodigoQR,
    Entrega,
    EntregaLinea,
    Grupo,
    Lote,
    LoteLinea,
    Organizacion,
    Parametro,
    Pedido,
    PrecioMaterial,
    PublicacionMaterial,
    Reciclador,
    Reto,
    RetoGrupo,
    SalidaSaco,
    Usuario,
    Zona,
    ZonaNivel,
)
from app.models.enums import (
    CategoriaEmpresa,
    DestinatarioBeneficio,
    EstadoCodigoQR,
    EstadoPedido,
    EstadoPublicacion,
    EstadoReto,
    Grado,
    Material,
    MotivoRechazoMaterial,
    OrigenMaterial,
    TipoCodigoQR,
    TipoGrupo,
)
from app.schemas.centros import PreciosCentro, ZonaDelCentro
from app.schemas.operacion import GrupoCrear, LineaPeso
from app.services import beneficios_service
from app.services.storage import url_publica
from app.services.comun import (
    ORIGEN_DE_ZONA,
    ORIGEN_ETIQUETA,
    ahora,
    conflicto,
    hoy,
    inicio_del_dia,
    invalido,
    no_existe,
    num,
)

ORIGENES_GRADO_A = (OrigenMaterial.hotel, OrigenMaterial.comercio)


# ---- Consultas de apoyo --------------------------------------------------------
def _parametro(db: Session, clave: str, defecto: int) -> int:
    valor = db.scalar(select(Parametro.valor).where(Parametro.clave == clave))
    return int(valor) if valor is not None else defecto


def _tabla_precios(db: Session, acopio_id: UUID | None) -> dict[tuple[Material, Grado], int]:
    """Precio por kilo que vale en un centro: el suyo si lo cambió; si no, el general."""
    tabla = {(p.material, p.grado): p.precio_kg for p in db.scalars(select(PrecioMaterial))}
    if acopio_id is not None:
        tabla |= {(p.material, p.grado): p.precio_kg
                  for p in db.scalars(select(AcopioPrecio).where(AcopioPrecio.acopio_id == acopio_id))}
    return tabla


def precios(db: Session, acopio_id: UUID | None = None) -> dict:
    tabla: dict[str, dict[str, int]] = defaultdict(dict)
    for (material, grado), valor in _tabla_precios(db, acopio_id).items():
        tabla[material.value][grado.value.lower()] = valor
    return dict(tabla)


def _bonos(db: Session, acopio_id: UUID | None):
    """Función que dice cuánto paga de más cada zona por kilo en ese centro."""
    propios = dict(db.execute(select(AcopioBono.zona_id, AcopioBono.bono_kg)
                              .where(AcopioBono.acopio_id == acopio_id)).all()) if acopio_id else {}
    general, minimo = _parametro(db, "bono_zona_kg", 0), _parametro(db, "nivel_minimo_bono", 4)

    def bono(zona: Zona) -> int:
        if zona.id in propios:
            return propios[zona.id]
        return general if zona.nivel_actual is not None and zona.nivel_actual >= minimo else 0
    return bono


def guardar_precios(db: Session, usuario: Usuario, datos: PreciosCentro) -> dict:
    for p in datos.precios:
        db.merge(AcopioPrecio(acopio_id=usuario.organizacion_id, material=p.material, grado=p.grado,
                              precio_kg=p.precio_kg, actualizado_por=usuario.id, actualizado_en=ahora()))
    db.flush()
    return precios(db, usuario.organizacion_id)


def actualizar_zona(db: Session, usuario: Usuario, zona_id: UUID, datos: ZonaDelCentro) -> dict:
    """El nivel es de la ciudad (lo ven todos); el bono es solo de este centro."""
    zona = db.scalar(select(Zona).where(Zona.id == zona_id, Zona.activa).with_for_update())
    if zona is None:
        raise no_existe("Esa zona no existe.")
    enviados = datos.model_fields_set
    if datos.nivel is not None and datos.nivel != zona.nivel_actual:
        zona.nivel_actual, zona.nivel_actualizado_en = datos.nivel, ahora()
        db.add(ZonaNivel(zona_id=zona.id, nivel=datos.nivel, usuario_id=usuario.id))
    if "bono" in enviados:
        clave = (usuario.organizacion_id, zona.id)
        if datos.bono is None:
            if propio := db.get(AcopioBono, clave):
                db.delete(propio)
        else:
            db.merge(AcopioBono(acopio_id=clave[0], zona_id=clave[1], bono_kg=datos.bono,
                                actualizado_por=usuario.id, actualizado_en=ahora()))
    db.flush()
    return {"id": zona.id, "nombre": zona.nombre, "nivel": zona.nivel_actual,
            "bono": _bonos(db, usuario.organizacion_id)(zona)}


def _reciclador(db: Session, usuario: Usuario, carnet: str) -> Reciclador:
    reciclador = db.scalar(
        select(Reciclador).join(CodigoQR, CodigoQR.id == Reciclador.carnet_id)
        .where(CodigoQR.codigo == carnet.strip().upper(), Reciclador.acopio_id == usuario.organizacion_id)
    )
    if reciclador is None:
        raise no_existe("Ese carnet no está registrado en este acopio.")
    return reciclador


def _codigo_libre(db: Session, usuario: Usuario, codigo: str, tipo: TipoCodigoQR) -> CodigoQR:
    qr = db.scalar(
        select(CodigoQR).where(CodigoQR.codigo == codigo.strip().upper(), CodigoQR.tipo == tipo).with_for_update()
    )
    libre = qr is not None and qr.estado == EstadoCodigoQR.sin_asignar and qr.acopio_id in (None, usuario.organizacion_id)
    if not libre:
        raise conflicto("Ese carnet no está en la reserva." if tipo == TipoCodigoQR.carnet
                        else "Ese saco no está disponible.")
    return qr


def _grupo(db: Session, usuario: Usuario, grupo_id: UUID) -> Grupo:
    grupo = db.get(Grupo, grupo_id)
    if grupo is None or grupo.acopio_id not in (None, usuario.organizacion_id):
        raise no_existe("Ese grupo no existe.")
    return grupo


def _nombre_punto(org: Organizacion, repetidos: dict[UUID, int], publicacion: PublicacionMaterial) -> str:
    """Nombre del punto limpio. Si la empresa tiene varias publicaciones, se distingue por la dirección."""
    return org.nombre if repetidos[org.id] == 1 else f"{org.nombre} · {publicacion.direccion}"


def _origen_punto(org: Organizacion) -> OrigenMaterial:
    return OrigenMaterial.hotel if org.categoria == CategoriaEmpresa.hotel else OrigenMaterial.comercio


def puntos_limpios(db: Session, incluir: set[UUID] | None = None) -> list[dict]:
    """Material limpio que hoteles y comercios publicaron para que lo recojan."""
    condicion = PublicacionMaterial.estado == EstadoPublicacion.publicado
    if incluir:
        condicion = or_(condicion, PublicacionMaterial.id.in_(incluir))
    filas = db.execute(
        select(PublicacionMaterial, Organizacion)
        .join(Organizacion, Organizacion.id == PublicacionMaterial.organizacion_id)
        .where(condicion).order_by(PublicacionMaterial.creado_en)
    ).all()
    repetidos: dict[UUID, int] = defaultdict(int)
    for _, org in filas:
        repetidos[org.id] += 1
    return [
        {
            "id": p.id,
            "nombre": _nombre_punto(org, repetidos, p),
            "kg": num(p.kg_aproximados) if p.kg_aproximados is not None else None,
            "bolsas": p.bolsas,
            "materiales": [m.value for m in p.materiales],
            "grado": "A",
            "origen": _origen_punto(org).value,
            "direccion": p.direccion,
            "horario": p.horario,
            "disponible": p.estado == EstadoPublicacion.publicado,
        }
        for p, org in filas
    ]


def zonas_activas(db: Session, acopio_id: UUID | None = None) -> list[dict]:
    bono = _bonos(db, acopio_id)
    zonas = db.scalars(
        select(Zona).where(Zona.activa).order_by(Zona.nivel_actual.desc().nulls_last(), Zona.nombre)
    ).all()
    return [
        {"id": z.id, "nombre": z.nombre, "tipo": z.tipo.value, "nivel": z.nivel_actual,
         "kg_linea_base": num(z.kg_linea_base), "kg_actuales": num(z.kg_actuales),
         "origen": ORIGEN_DE_ZONA[z.tipo.value], "bono": bono(z)}
        for z in zonas
    ]


def cartelera(db: Session) -> dict:
    """Lo que se muestra a la entrada del acopio: a dónde conviene ir hoy."""
    return {
        "zonas": zonas_activas(db),
        "puntos_limpios": [p for p in puntos_limpios(db) if p["disponible"]],
        "bono_zona_kg": _parametro(db, "bono_zona_kg", 0),
        "nivel_minimo_bono": _parametro(db, "nivel_minimo_bono", 4),
    }


def _retos_abiertos(db: Session) -> list[Reto]:
    return list(db.scalars(
        select(Reto).where(Reto.estado == EstadoReto.publicado, Reto.fecha_limite >= hoy()).order_by(Reto.fecha_limite)
    ))


def progreso_retos(db: Session, grupo_ids: list[UUID] | None = None) -> dict[tuple[UUID, UUID], float]:
    """Kilos que lleva cada grupo en cada reto en el que está inscrito: {(reto, grupo): kg}."""
    filas = db.execute(text("select reto_id, grupo_id, kg_logrados from v_progreso_retos")).all()
    return {(r, g): num(kg) for r, g, kg in filas if grupo_ids is None or g in grupo_ids}


# ---- Panel ---------------------------------------------------------------------
def panel(db: Session, usuario: Usuario) -> dict:
    """Todo lo que usan las pantallas del acopio, en una sola consulta."""
    acopio_id = usuario.organizacion_id
    recicladores = list(db.scalars(
        select(Reciclador).where(Reciclador.acopio_id == acopio_id, Reciclador.activo).order_by(Reciclador.nombre)
    ))
    ids = [r.id for r in recicladores]

    # Sacos que están fuera, con el destino con el que salieron
    puntos = {p["id"]: p for p in puntos_limpios(
        db, set(db.scalars(select(SalidaSaco.publicacion_id).where(
            SalidaSaco.acopio_id == acopio_id, SalidaSaco.devuelto_en.is_(None), SalidaSaco.publicacion_id.is_not(None)
        )))
    )}
    sacos = {}
    for salida, codigo, zona in db.execute(
        select(SalidaSaco, CodigoQR.codigo, Zona.nombre)
        .join(CodigoQR, CodigoQR.id == SalidaSaco.saco_id)
        .outerjoin(Zona, Zona.id == SalidaSaco.zona_destino_id)
        .where(SalidaSaco.acopio_id == acopio_id, SalidaSaco.devuelto_en.is_(None))
    ):
        destino = zona or puntos.get(salida.publicacion_id, {}).get("nombre") or "Punto limpio"
        sacos[salida.reciclador_id] = {"codigo": codigo, "desde": salida.entregado_en, "destino": destino}

    beneficios = beneficios_service.vigentes(db, DestinatarioBeneficio.reciclador)
    nombres = beneficios_service.nombres_unicos(beneficios)
    progreso = beneficios_service.progreso_recicladores(db, ids, [b for b, _, _ in beneficios])

    ultimas: dict[UUID, list] = defaultdict(list)
    for reciclador_id, creado_en, material, kg in db.execute(
        select(Entrega.reciclador_id, Entrega.creado_en, EntregaLinea.material, EntregaLinea.kg)
        .join(EntregaLinea, EntregaLinea.entrega_id == Entrega.id)
        .where(Entrega.reciclador_id.in_(ids), EntregaLinea.aceptado)
        .order_by(Entrega.creado_en.desc())
    ) if ids else []:
        if len(ultimas[reciclador_id]) < 5:
            ultimas[reciclador_id].append({"fecha": creado_en, "material": material.value, "kg": num(kg)})

    # Grupos y el reto en el que está cada uno (el más reciente que siga vigente)
    grupos = list(db.scalars(
        select(Grupo).where(or_(Grupo.acopio_id == acopio_id, Grupo.acopio_id.is_(None))).order_by(Grupo.creado_en)
    ))
    miembros = dict(db.execute(
        select(Reciclador.grupo_id, func.count()).where(Reciclador.activo, Reciclador.grupo_id.is_not(None))
        .group_by(Reciclador.grupo_id)
    ).all())
    zonas_nombre = dict(db.execute(select(Zona.id, Zona.nombre)).all())
    retos = _retos_abiertos(db)
    retos_por_id = {r.id: r for r in retos}
    kg_reto = progreso_retos(db)
    inscripciones: dict[UUID, RetoGrupo] = {}
    invitaciones: dict[UUID, set[UUID]] = defaultdict(set)
    for rg in db.scalars(select(RetoGrupo).where(RetoGrupo.reto_id.in_(list(retos_por_id)))) if retos else []:
        if rg.inscrito_en is None:
            invitaciones[rg.grupo_id].add(rg.reto_id)
        elif rg.grupo_id not in inscripciones or rg.inscrito_en > inscripciones[rg.grupo_id].inscrito_en:
            inscripciones[rg.grupo_id] = rg
    inscritos_por_reto: dict[UUID, int] = defaultdict(int)
    for rg in inscripciones.values():
        inscritos_por_reto[rg.reto_id] += 1

    def reto_de(grupo: Grupo) -> dict | None:
        rg = inscripciones.get(grupo.id)
        if rg is None:
            return None
        reto = retos_por_id[rg.reto_id]
        return {"id": reto.id, "nombre": reto.nombre, "kg_objetivo": num(reto.kg_objetivo),
                "kg": kg_reto.get((reto.id, grupo.id), 0), "cumplido": rg.cumplido_en is not None}

    def retos_para(grupo: Grupo) -> list[UUID]:
        """Retos en los que el grupo se puede inscribir: abiertos con cupo o donde lo invitaron."""
        return [
            r.id for r in retos
            if (r.abierto_a_todos and (r.max_grupos is None or inscritos_por_reto[r.id] < r.max_grupos))
            or r.id in invitaciones[grupo.id]
        ]

    # Cifras del día
    desde = inicio_del_dia()
    del_dia = db.execute(
        select(Entrega.id, Entrega.origen, Entrega.total_pagado, Entrega.bono_zona,
               EntregaLinea.material, EntregaLinea.kg, EntregaLinea.aceptado)
        .outerjoin(EntregaLinea, EntregaLinea.entrega_id == Entrega.id)
        .where(Entrega.acopio_id == acopio_id, Entrega.creado_en >= desde)
    ).all()
    por_material = {m.value: Decimal(0) for m in Material}
    por_origen = {o.value: Decimal(0) for o in OrigenMaterial}
    pagos: dict[UUID, int] = {}
    rechazado = zonas_altas = Decimal(0)
    for entrega_id, origen, total, bono, material, kg, aceptado in del_dia:
        pagos[entrega_id] = total
        if material is None:
            continue
        if aceptado:
            por_material[material.value] += kg
            por_origen[origen.value] += kg
            if bono:
                zonas_altas += kg
        else:
            rechazado += kg

    inventario = db.execute(
        text("select material, grado, kg_disponibles from v_inventario_disponible "
             "where acopio_id = :a order by kg_disponibles desc"), {"a": acopio_id}
    ).all()
    # De qué sacos salió el material que todavía no está en un lote
    en_lotes = select(LoteLinea.entrega_linea_id, func.sum(LoteLinea.kg).label("kg")).group_by(
        LoteLinea.entrega_linea_id).subquery()
    libre = EntregaLinea.kg - func.coalesce(en_lotes.c.kg, 0)
    entradas = db.execute(
        select(EntregaLinea.material, Entrega.grado, libre, Entrega.creado_en, Reciclador.nombre, CodigoQR.codigo)
        .join(Entrega, Entrega.id == EntregaLinea.entrega_id)
        .join(Reciclador, Reciclador.id == Entrega.reciclador_id)
        .outerjoin(SalidaSaco, SalidaSaco.id == Entrega.salida_saco_id)
        .outerjoin(CodigoQR, CodigoQR.id == SalidaSaco.saco_id)
        .outerjoin(en_lotes, en_lotes.c.entrega_linea_id == EntregaLinea.id)
        .where(Entrega.acopio_id == acopio_id, EntregaLinea.aceptado, libre > 0)
        .order_by(Entrega.creado_en.desc()).limit(100)
    ).all()
    pedidos = db.execute(
        select(Pedido, Organizacion.nombre).join(Organizacion, Organizacion.id == Pedido.transformadora_id)
        .where(Pedido.estado.in_((EstadoPedido.enviado, EstadoPedido.en_preparacion)),
               or_(Pedido.acopio_id.is_(None), Pedido.acopio_id == acopio_id))
        .order_by(Pedido.fecha_deseada)
    ).all()
    lotes = db.execute(
        select(Lote, Organizacion.nombre)
        .outerjoin(Pedido, Pedido.id == Lote.pedido_id)
        .outerjoin(Organizacion, Organizacion.id == Pedido.transformadora_id)
        .where(Lote.acopio_id == acopio_id).order_by(Lote.creado_en.desc()).limit(60)
    ).all()

    def libres(tipo: TipoCodigoQR) -> list[str]:
        return list(db.scalars(
            select(CodigoQR.codigo).where(
                CodigoQR.tipo == tipo, CodigoQR.estado == EstadoCodigoQR.sin_asignar,
                or_(CodigoQR.acopio_id.is_(None), CodigoQR.acopio_id == acopio_id),
            ).order_by(CodigoQR.codigo)
        ))

    zonas = zonas_activas(db, acopio_id)
    en_espera = beneficios_service.esperan_saco(db, ids)
    return {
        "acopio": usuario.organizacion.nombre if usuario.organizacion else "Centro de acopio",
        "recicladores": [
            {
                "id": r.id, "carnet": r.carnet.codigo if r.carnet else None, "nombre": r.nombre,
                "apodo": r.apodo, "foto": url_publica(r.foto_ruta), "grupo": r.grupo.nombre if r.grupo else None,
                "saco": sacos.get(r.id), "tiene_documento": r.documento is not None, "tiene_cuenta": r.usuario_id is not None,
                "progreso": {str(b.id): progreso.get((r.id, b.id), 0) for b, _, _ in beneficios},
                "entregas": ultimas.get(r.id, []),
                "esperan_saco": [b for persona, b in en_espera if persona == r.id],
            }
            for r in recicladores if r.carnet is not None
        ],
        "grupos": [
            {"id": g.id, "nombre": g.nombre, "tipo": g.tipo.value, "zona": zonas_nombre.get(g.zona_id),
             "miembros": miembros.get(g.id, 0), "reto": reto_de(g), "retos_disponibles": retos_para(g)}
            for g in grupos
        ],
        "beneficios": [
            {"id": b.id, "nombre": nombres[b.id], "kg": num(b.kg_requeridos), "cupos_disponibles": cupos}
            for b, _, cupos in beneficios
        ],
        "retos": [{"id": r.id, "nombre": r.nombre, "kg_objetivo": num(r.kg_objetivo)} for r in retos],
        "sacos_libres": libres(TipoCodigoQR.saco),
        "carnets_libres": libres(TipoCodigoQR.carnet),
        "zonas": zonas,
        "puntos_limpios": [p for p in puntos.values() if p["disponible"]],
        "precios": precios(db, acopio_id),
        "bono_zona_kg": _parametro(db, "bono_zona_kg", 0),
        "nivel_minimo_bono": _parametro(db, "nivel_minimo_bono", 4),
        "dia": {
            "pagado": sum(pagos.values()),
            "atendidos": len(pagos),
            "kg_rechazados": num(rechazado),
            "kg_zonas_altas": num(zonas_altas),
            "por_material": {m: num(kg) for m, kg in por_material.items()},
            "por_origen": {o: num(kg) for o, kg in por_origen.items()},
        },
        "nuevos_semana": db.scalar(
            select(func.count()).where(Reciclador.acopio_id == acopio_id,
                                       Reciclador.creado_en >= ahora() - timedelta(days=7))
        ) or 0,
        "inventario": [{"material": m, "grado": g, "kg": num(kg)} for m, g, kg in inventario],
        "entradas": [
            {"material": m.value, "grado": g.value, "kg": num(kg), "fecha": fecha, "reciclador": nombre, "saco": saco}
            for m, g, kg, fecha, nombre, saco in entradas
        ],
        "pedidos": [
            {"id": p.id, "codigo": p.codigo, "empresa": empresa, "material": p.material.value,
             "grado": p.grado.value, "kg": num(p.kg), "fecha": p.fecha_deseada, "estado": p.estado.value}
            for p, empresa in pedidos
        ],
        "lotes": [
            {"id": lote.id, "codigo": lote.codigo, "material": lote.material.value, "grado": lote.grado.value,
             "kg": num(lote.kg), "estado": lote.estado.value, "empresa": empresa, "nombre": lote.nombre,
             "presentacion": lote.presentacion, "descripcion": lote.descripcion, "foto": url_publica(lote.foto_ruta),
             "precio_kg": lote.precio_kg, "certificado": lote.certificado.numero if lote.certificado else None}
            for lote, empresa in lotes
        ],
    }


# ---- Recicladores y grupos -----------------------------------------------------
def registrar_reciclador(
    db: Session, usuario: Usuario, *, nombre: str, carnet: str, documento: str | None,
    telefono: str | None, foto_ruta: str | None,
) -> Reciclador:
    nombre = nombre.strip()
    if len(nombre) < 2:
        raise invalido("Escribe el nombre o apodo.")
    documento = "".join(c for c in documento or "" if c.isdigit()) or None
    telefono = "".join(c for c in telefono or "" if c.isdigit()) or None
    if documento and not 6 <= len(documento) <= 10:
        raise invalido("La cédula debe tener entre 6 y 10 dígitos.")
    if telefono and len(telefono) != 10:
        raise invalido("Escribe un celular de 10 dígitos.")
    previa = db.scalar(select(Reciclador).where(Reciclador.documento == documento)) if documento else None
    if previa is not None:
        if previa.acopio_id is not None or previa.carnet_id is not None:
            raise conflicto("Ya hay un reciclador registrado con esa cédula.")
        # Se había registrado por su cuenta: entra al centro con su misma ficha
        from app.services import recicladores_service
        previa.telefono_familiar = telefono or previa.telefono_familiar
        previa.foto_ruta = foto_ruta or previa.foto_ruta
        return recicladores_service.entrar(db, usuario, previa, carnet)
    qr = _codigo_libre(db, usuario, carnet, TipoCodigoQR.carnet)
    qr.estado, qr.acopio_id = EstadoCodigoQR.asignado, usuario.organizacion_id
    reciclador = Reciclador(
        nombre=nombre[:60], documento=documento, telefono_familiar=telefono, foto_ruta=foto_ruta,
        carnet_id=qr.id, acopio_id=usuario.organizacion_id, registrado_por=usuario.id,
    )
    db.add(reciclador)
    try:
        db.flush()
    except IntegrityError:
        raise conflicto("Ese carnet o esa cédula ya están en uso.") from None
    return reciclador


def crear_grupo(db: Session, usuario: Usuario, datos: GrupoCrear) -> Grupo:
    if db.scalar(select(Grupo.id).where(func.lower(Grupo.nombre) == datos.nombre.lower())):
        raise conflicto("Ya hay un grupo con ese nombre.")
    zona_id = None
    if datos.zona:
        zona_id = db.scalar(select(Zona.id).where(func.lower(Zona.nombre) == datos.zona.strip().lower()))
        if zona_id is None:
            raise no_existe("Esa zona no existe.")
    grupo = Grupo(nombre=datos.nombre, tipo=TipoGrupo(datos.tipo), zona_id=zona_id, acopio_id=usuario.organizacion_id)
    db.add(grupo)
    try:
        db.flush()
    except IntegrityError:
        raise conflicto("Ya hay un grupo con ese nombre.") from None
    return grupo


def cambiar_grupo(db: Session, usuario: Usuario, carnet: str, grupo_id: UUID | None) -> Reciclador:
    """Una persona está en un solo grupo. Con grupo_id vacío sale del que tenía."""
    reciclador = _reciclador(db, usuario, carnet)
    reciclador.grupo_id = _grupo(db, usuario, grupo_id).id if grupo_id else None
    db.flush()
    return reciclador


def inscribir_en_reto(db: Session, usuario: Usuario, grupo_id: UUID, reto_id: UUID) -> RetoGrupo:
    grupo = _grupo(db, usuario, grupo_id)
    reto = db.scalar(select(Reto).where(Reto.id == reto_id).with_for_update())
    if reto is None:
        raise no_existe("Ese reto no existe.")
    if reto.estado != EstadoReto.publicado or reto.fecha_limite < hoy():
        raise conflicto("Ese reto ya terminó.")
    vigentes = [r.id for r in _retos_abiertos(db)]
    filas = list(db.scalars(select(RetoGrupo).where(RetoGrupo.reto_id.in_(vigentes))))
    if any(rg.grupo_id == grupo.id and rg.inscrito_en is not None for rg in filas):
        raise conflicto(f"{grupo.nombre} ya está en un reto. Podrá entrar a otro cuando termine.")
    propia = next((rg for rg in filas if rg.grupo_id == grupo.id and rg.reto_id == reto.id), None)
    if not reto.abierto_a_todos and propia is None:
        raise conflicto("Ese reto es solo para los grupos invitados.")
    inscritos = sum(1 for rg in filas if rg.reto_id == reto.id and rg.inscrito_en is not None)
    if reto.abierto_a_todos and reto.max_grupos is not None and inscritos >= reto.max_grupos:
        raise conflicto("Ese reto ya completó el número de grupos.")
    if propia is None:
        propia = RetoGrupo(reto_id=reto.id, grupo_id=grupo.id)
        db.add(propia)
    propia.inscrito_en = ahora()
    db.flush()
    return propia


# ---- Sacos ---------------------------------------------------------------------
def entregar_saco(
    db: Session, usuario: Usuario, *, carnet: str, saco: str, zona_id: UUID | None, publicacion_id: UUID | None,
) -> SalidaSaco:
    reciclador = _reciclador(db, usuario, carnet)
    activo = db.scalar(
        select(CodigoQR.codigo).join(SalidaSaco, SalidaSaco.saco_id == CodigoQR.id)
        .where(SalidaSaco.reciclador_id == reciclador.id, SalidaSaco.devuelto_en.is_(None))
    )
    if activo:
        raise conflicto(f"{reciclador.nombre} ya tiene el saco {activo}. Debe devolverlo antes de llevarse otro.")
    if (zona_id is None) == (publicacion_id is None):
        raise invalido("Elige un destino: una zona o un punto limpio.")
    if zona_id is not None:
        zona = db.get(Zona, zona_id)
        if zona is None or not zona.activa:
            raise no_existe("Esa zona no existe.")
    else:
        publicacion = db.scalar(
            select(PublicacionMaterial).where(PublicacionMaterial.id == publicacion_id).with_for_update()
        )
        if publicacion is None:
            raise no_existe("Ese punto limpio no existe.")
        if publicacion.estado != EstadoPublicacion.publicado:
            raise conflicto("Otra persona ya va por ese material.")
        publicacion.estado = EstadoPublicacion.asignado
    qr = _codigo_libre(db, usuario, saco, TipoCodigoQR.saco)
    qr.estado, qr.acopio_id = EstadoCodigoQR.asignado, usuario.organizacion_id
    salida = SalidaSaco(saco_id=qr.id, reciclador_id=reciclador.id, acopio_id=usuario.organizacion_id,
                        zona_destino_id=zona_id, publicacion_id=publicacion_id, operador_id=usuario.id)
    db.add(salida)
    try:
        db.flush()
    except IntegrityError:
        raise conflicto("Ese saco ya salió o la persona ya tiene uno.") from None
    return salida


# ---- Recibir material ----------------------------------------------------------
def recibir_material(
    db: Session, usuario: Usuario, *, saco: str, origen: OrigenMaterial, grado: Grado,
    lineas: list[LineaPeso], beneficios: list[UUID], foto_ruta: str | None, zona_id: UUID | None = None,
) -> dict:
    """Pesa lo que trae el saco, calcula el pago y actualiza todo lo que depende de esos kilos."""
    salida = db.scalar(
        select(SalidaSaco).join(CodigoQR, CodigoQR.id == SalidaSaco.saco_id)
        .where(CodigoQR.codigo == saco.strip().upper(), SalidaSaco.acopio_id == usuario.organizacion_id,
               SalidaSaco.devuelto_en.is_(None))
        .with_for_update(of=SalidaSaco)
    )
    if salida is None:
        raise conflicto("Ese saco no está entregado a nadie.")
    if grado == Grado.A and origen not in ORIGENES_GRADO_A:
        raise invalido("Solo el material de hoteles y comercios puede ser Grado A.")
    if not lineas:
        raise invalido("Pesa al menos un plástico.")

    reciclador = db.get(Reciclador, salida.reciclador_id)
    # El operador puede corregir el lugar: a veces la persona recolecta en una zona distinta a la que iba
    if zona_id is not None and salida.publicacion_id is not None:
        raise invalido("Ese saco venía de un punto limpio.")
    zona = db.get(Zona, zona_id or salida.zona_destino_id) if zona_id or salida.zona_destino_id else None
    if zona_id is not None and (zona is None or not zona.activa):
        raise no_existe("Esa zona no existe.")
    tabla = _tabla_precios(db, usuario.organizacion_id)

    entrega = Entrega(
        salida_saco_id=salida.id, reciclador_id=reciclador.id, acopio_id=usuario.organizacion_id,
        operador_id=usuario.id, origen=origen, grado=grado, zona_id=zona.id if zona else None,
        publicacion_id=salida.publicacion_id, grupo_id=reciclador.grupo_id, foto_bascula_ruta=foto_ruta,
        lineas=[
            EntregaLinea(
                material=linea.material, kg=linea.kg, aceptado=linea.aceptado,
                motivo_rechazo=None if linea.aceptado else (linea.motivo or MotivoRechazoMaterial.otro),
                precio_kg=tabla.get((linea.material, grado), 0) if linea.aceptado else 0,
            )
            for linea in lineas
        ],
    )
    aceptados = sum((linea.kg for linea in lineas if linea.aceptado), Decimal(0))
    total_kg = sum((linea.kg for linea in lineas), Decimal(0))
    material = sum(round(linea.kg * tabla.get((linea.material, grado), 0)) for linea in lineas if linea.aceptado)

    # Bono: un extra por cada kilo aceptado, según la zona
    bono = round(aceptados * _bonos(db, usuario.organizacion_id)(zona)) if zona is not None else 0
    entrega.bono_zona = bono
    entrega.total_pagado = material + bono
    entrega.pagado_en = ahora()
    db.add(entrega)

    # El saco vuelve a la reserva
    salida.devuelto_en = ahora()
    db.get(CodigoQR, salida.saco_id).estado = EstadoCodigoQR.sin_asignar

    # Lo que salió de la zona ya no está allá: baja la basura estimada (indicador de la Alcaldía)
    if zona is not None:
        zona.kg_actuales = max(Decimal(0), zona.kg_actuales - total_kg)
    if salida.publicacion_id is not None:
        publicacion = db.get(PublicacionMaterial, salida.publicacion_id)
        publicacion.estado = EstadoPublicacion.recogido
        publicacion.kg_verificados = aceptados
    db.flush()
    db.refresh(entrega)

    # Reto del grupo: si con este saco llegó a la meta, queda cumplido
    retos_cumplidos = []
    if reciclador.grupo_id is not None:
        avance = progreso_retos(db, [reciclador.grupo_id])
        for rg, reto in db.execute(
            select(RetoGrupo, Reto).join(Reto, Reto.id == RetoGrupo.reto_id)
            .where(RetoGrupo.grupo_id == reciclador.grupo_id, RetoGrupo.inscrito_en.is_not(None),
                   RetoGrupo.cumplido_en.is_(None), Reto.estado == EstadoReto.publicado)
        ):
            if Decimal(str(avance.get((reto.id, reciclador.grupo_id), 0))) >= reto.kg_objetivo:
                rg.cumplido_en = ahora()
                retos_cumplidos.append(reto.nombre)

    # Beneficios que el operador entrega en este mismo momento
    entregados = [beneficios_service.entregar_a_reciclador(db, b, reciclador, usuario).nombre
                  for b in dict.fromkeys(beneficios)]
    db.flush()

    return {
        "codigo": entrega.codigo,
        "reciclador": reciclador.nombre,
        "origen": ORIGEN_ETIQUETA[origen.value],
        "grado": grado.value,
        "lineas": [
            {"material": linea.material.value, "kg": num(linea.kg), "aceptado": linea.aceptado,
             "precio_kg": linea.precio_kg, "subtotal": linea.subtotal}
            for linea in entrega.lineas
        ],
        "kg_aceptados": num(aceptados),
        "kg_rechazados": num(total_kg - aceptados),
        "bono_zona": bono,
        "total_pagado": entrega.total_pagado,
        "beneficios_entregados": entregados,
        "retos_cumplidos": retos_cumplidos,
    }


def entregar_beneficio(db: Session, usuario: Usuario, carnet: str, beneficio_id: UUID) -> dict:
    reciclador = _reciclador(db, usuario, carnet)
    beneficio = beneficios_service.entregar_a_reciclador(db, beneficio_id, reciclador, usuario)
    return {"beneficio": beneficio.nombre, "reciclador": reciclador.nombre}
