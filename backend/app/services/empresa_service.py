"""Empresa aliada (hoteles y comercios): beneficios, material listo para recoger y retos colectivos.

Se conecta con el acopio: los kilos que el acopio recibe hacen avanzar los beneficios de cada
reciclador y los retos de cada grupo, y el material publicado aquí aparece como "punto limpio"
en la pantalla de entregar saco.
"""

from collections import defaultdict
from datetime import timedelta
from decimal import Decimal
from uuid import UUID

from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session

from app.models import (
    Beneficio,
    Entrega,
    EntregaLinea,
    Grupo,
    Organizacion,
    PublicacionMaterial,
    Reciclador,
    Reto,
    RetoGrupo,
    RetoPatrocinador,
    Usuario,
    Zona,
)
from app.models.enums import (
    DestinatarioBeneficio,
    EstadoBeneficio,
    EstadoPublicacion,
    EstadoReto,
    Grado,
    Material,
    TipoOrganizacion,
)
from app.schemas.operacion import BeneficioCrear, RetoCrear
from app.services import beneficios_service
from app.services.acopio_service import progreso_retos
from app.services.storage import url_publica
from app.services.comun import conflicto, dia_local, hoy, inicio_del_dia, invalido, no_existe, num

DIAS = ["lun", "mar", "mié", "jue", "vie", "sáb", "dom"]


def _zona(db: Session, nombre: str | None) -> UUID | None:
    """Id de la zona por nombre. Vacío significa todas las zonas."""
    if not nombre:
        return None
    zona_id = db.scalar(select(Zona.id).where(func.lower(Zona.nombre) == nombre.strip().lower(), Zona.activa))
    if zona_id is None:
        raise no_existe("Esa zona no existe.")
    return zona_id


def _retos(db: Session, org_id: UUID) -> list[dict]:
    retos = list(db.scalars(
        select(Reto).where(Reto.organizacion_id == org_id, Reto.estado != EstadoReto.borrador)
        .order_by(Reto.creado_en.desc())
    ))
    if not retos:
        return []
    ids = [r.id for r in retos]
    zonas = dict(db.execute(select(Zona.id, Zona.nombre)).all())
    patrocinadores: dict[UUID, list[str]] = defaultdict(list)
    for reto_id, nombre in db.execute(
        select(RetoPatrocinador.reto_id, Organizacion.nombre)
        .join(Organizacion, Organizacion.id == RetoPatrocinador.organizacion_id)
        .where(RetoPatrocinador.reto_id.in_(ids)).order_by(Organizacion.nombre)
    ):
        patrocinadores[reto_id].append(nombre)
    avance = progreso_retos(db)
    miembros = dict(db.execute(
        select(Reciclador.grupo_id, func.count()).where(Reciclador.activo, Reciclador.grupo_id.is_not(None))
        .group_by(Reciclador.grupo_id)
    ).all())
    grupos: dict[UUID, list[dict]] = defaultdict(list)
    for rg, nombre in db.execute(
        select(RetoGrupo, Grupo.nombre).join(Grupo, Grupo.id == RetoGrupo.grupo_id)
        .where(RetoGrupo.reto_id.in_(ids))
    ):
        grupos[rg.reto_id].append({
            "nombre": nombre, "kg": avance.get((rg.reto_id, rg.grupo_id), 0),
            "invitado": rg.inscrito_en is None, "cumplido": rg.cumplido_en is not None,
            "miembros": miembros.get(rg.grupo_id, 0),
        })
    return [
        {
            "id": r.id, "nombre": r.nombre, "kg_objetivo": num(r.kg_objetivo), "inicio": r.fecha_inicio,
            "fin": r.fecha_limite, "zona": zonas.get(r.zona_id), "abierto": r.abierto_a_todos,
            "max_grupos": r.max_grupos, "premio": r.premio_descripcion, "por_persona": r.premio_por_persona,
            "cupos": r.cupos, "patrocinadores": patrocinadores.get(r.id, []),
            "grupos": sorted(grupos.get(r.id, []), key=lambda g: -g["kg"]),
        }
        for r in retos
    ]


def panel(db: Session, usuario: Usuario) -> dict:
    org = usuario.organizacion
    beneficios = list(db.scalars(
        select(Beneficio).where(Beneficio.organizacion_id == org.id,
                                Beneficio.destinatario == DestinatarioBeneficio.reciclador)
        .order_by(Beneficio.creado_en.desc())
    ))
    usados = beneficios_service.usados(db, [b.id for b in beneficios])
    zonas = {z.id: z for z in db.scalars(select(Zona).where(Zona.activa).order_by(Zona.nombre))}
    retos = _retos(db, org.id)

    # Zonas que la empresa apoya: las de sus beneficios y retos. Si alguno es para todas, son todas.
    apoyadas = {b.zona_id for b in beneficios} | set(
        db.scalars(select(Reto.zona_id).where(Reto.organizacion_id == org.id))
    )
    if org.zona_id:
        apoyadas.add(org.zona_id)
    todas = None in apoyadas or not apoyadas
    zonas_apoyadas = list(zonas) if todas else [z for z in apoyadas if z in zonas]

    # Kilos de los últimos 7 días: de las zonas que apoya y del material que la propia empresa entregó
    desde = inicio_del_dia(hoy() - timedelta(days=6))
    filas = db.execute(
        select(Entrega.creado_en, Entrega.zona_id, Entrega.grado, PublicacionMaterial.organizacion_id,
               func.sum(EntregaLinea.kg))
        .join(EntregaLinea, EntregaLinea.entrega_id == Entrega.id)
        .outerjoin(PublicacionMaterial, PublicacionMaterial.id == Entrega.publicacion_id)
        .where(EntregaLinea.aceptado, Entrega.creado_en >= desde,
               or_(Entrega.zona_id.in_(zonas_apoyadas), PublicacionMaterial.organizacion_id == org.id))
        .group_by(Entrega.id, PublicacionMaterial.organizacion_id)
    ).all()
    por_dia = {hoy() - timedelta(days=d): Decimal(0) for d in range(6, -1, -1)}
    por_zona: dict[str, Decimal] = defaultdict(Decimal)
    grado_a = Decimal(0)
    for creado_en, zona_id, grado, _, kg in filas:
        dia = dia_local(creado_en)
        if dia in por_dia:
            por_dia[dia] += kg
        por_zona[zonas[zona_id].nombre if zona_id in zonas else "Tu material"] += kg
        if grado == Grado.A:
            grado_a += kg

    base = sum((zonas[z].kg_linea_base for z in zonas_apoyadas), Decimal(0))
    queda = sum((zonas[z].kg_actuales for z in zonas_apoyadas), Decimal(0))
    publicaciones = list(db.scalars(
        select(PublicacionMaterial)
        .where(PublicacionMaterial.organizacion_id == org.id, PublicacionMaterial.estado != EstadoPublicacion.cancelado)
        .order_by(PublicacionMaterial.creado_en.desc())
    ))
    grupos = db.execute(
        select(Grupo.nombre, func.count(Reciclador.id))
        .outerjoin(Reciclador, (Reciclador.grupo_id == Grupo.id) & Reciclador.activo)
        .group_by(Grupo.id).order_by(Grupo.nombre)
    ).all()
    aliadas = db.scalars(
        select(Organizacion.nombre).where(
            Organizacion.activa, Organizacion.id != org.id,
            Organizacion.tipo.in_((TipoOrganizacion.empresa_aliada, TipoOrganizacion.transformadora)),
        ).order_by(Organizacion.nombre)
    ).all()

    return {
        "empresa": org.nombre,
        "direccion": org.direccion,
        "beneficios": [
            {"id": b.id, "tipo": b.tipo.value, "nombre": b.nombre, "kg": num(b.kg_requeridos), "cupos": b.cupos,
             "usados": usados.get(b.id, 0), "zona": zonas[b.zona_id].nombre if b.zona_id in zonas else None,
             "hasta": b.vigente_hasta, "estado": b.estado.value}
            for b in beneficios
        ],
        "semana": [[DIAS[d.weekday()], num(kg)] for d, kg in por_dia.items()],
        "zonas": sorted(([z, num(kg)] for z, kg in por_zona.items()), key=lambda x: -x[1]),
        "kg_grado_a": num(grado_a),
        "reduccion": round(100 * (base - queda) / base) if base > 0 else 0,
        "metas_cumplidas": sum(1 for r in retos for g in r["grupos"] if g["cumplido"]),
        "publicaciones": [
            {"id": p.id, "lugar": p.direccion, "materiales": [m.value for m in p.materiales],
             "kg": num(p.kg_verificados if p.estado == EstadoPublicacion.recogido else p.kg_aproximados)
             if (p.kg_verificados is not None or p.kg_aproximados is not None) else None,
             "bolsas": p.bolsas, "horario": p.horario, "estado": p.estado.value, "foto": url_publica(p.foto_ruta)}
            for p in publicaciones
        ],
        "retos": retos,
        "catalogo": {
            "zonas": [z.nombre for z in zonas.values()],
            "grupos": {nombre: n for nombre, n in grupos},
            "patrocinadores": list(aliadas),
        },
    }


def crear_beneficio(db: Session, usuario: Usuario, datos: BeneficioCrear) -> Beneficio:
    beneficios_service.validar_fecha(datos.hasta)
    beneficio = Beneficio(
        organizacion_id=usuario.organizacion_id, destinatario=DestinatarioBeneficio.reciclador, tipo=datos.tipo,
        nombre=datos.nombre, kg_requeridos=datos.kg, cupos=datos.cupos, zona_id=_zona(db, datos.zona),
        vigente_hasta=datos.hasta, estado=EstadoBeneficio.activo, creado_por=usuario.id,
    )
    db.add(beneficio)
    db.flush()
    return beneficio


def publicar_material(
    db: Session, usuario: Usuario, *, materiales: list[Material], kg: Decimal | None, bolsas: int | None,
    direccion: str, horario: str, foto_ruta: str | None,
) -> PublicacionMaterial:
    materiales = list(dict.fromkeys(materiales))
    if not materiales:
        raise invalido("Elige al menos un plástico.")
    if not (kg and kg > 0) and not (bolsas and bolsas > 0):
        raise invalido("Escribe los kilos o el número de bolsas.")
    direccion, horario = direccion.strip(), horario.strip()
    if not direccion or not horario:
        raise invalido("Escribe la dirección y el horario.")
    publicacion = PublicacionMaterial(
        organizacion_id=usuario.organizacion_id, materiales=materiales, kg_aproximados=kg if kg and kg > 0 else None,
        bolsas=bolsas if bolsas and bolsas > 0 else None, direccion=direccion[:90], horario=horario[:60],
        foto_ruta=foto_ruta, publicado_por=usuario.id,
    )
    db.add(publicacion)
    db.flush()
    return publicacion


def retirar_material(db: Session, usuario: Usuario, publicacion_id: UUID) -> PublicacionMaterial:
    publicacion = db.scalar(
        select(PublicacionMaterial)
        .where(PublicacionMaterial.id == publicacion_id, PublicacionMaterial.organizacion_id == usuario.organizacion_id)
        .with_for_update()
    )
    if publicacion is None:
        raise no_existe("Esa publicación no existe.")
    if publicacion.estado != EstadoPublicacion.publicado:
        raise conflicto("Un reciclador ya va por ese material; no se puede retirar.")
    publicacion.estado = EstadoPublicacion.cancelado
    db.flush()
    return publicacion


def crear_reto(db: Session, usuario: Usuario, datos: RetoCrear) -> Reto:
    if datos.fin < hoy():
        raise invalido("La fecha final ya pasó.")
    if datos.fin <= datos.inicio:
        raise invalido("El reto debe terminar después de empezar.")
    if not datos.abierto and not datos.grupos:
        raise invalido("Elige los grupos invitados.")
    reto = Reto(
        organizacion_id=usuario.organizacion_id, nombre=datos.nombre, kg_objetivo=datos.kg_objetivo,
        fecha_inicio=datos.inicio, fecha_limite=datos.fin, zona_id=_zona(db, datos.zona),
        abierto_a_todos=datos.abierto, max_grupos=datos.max_grupos if datos.abierto else None,
        premio_por_persona=datos.por_persona, premio_descripcion=datos.premio, cupos=datos.cupos,
        estado=EstadoReto.publicado, creado_por=usuario.id,
    )
    db.add(reto)
    db.flush()
    if not datos.abierto:
        nombres = {n.strip().lower() for n in datos.grupos}
        grupos = list(db.scalars(select(Grupo).where(func.lower(Grupo.nombre).in_(nombres))))
        if len(grupos) != len(nombres):
            raise no_existe("Alguno de los grupos invitados no existe.")
        db.add_all(RetoGrupo(reto_id=reto.id, grupo_id=g.id, invitado=True) for g in grupos)
    if datos.patrocinadores:
        nombres = {n.strip().lower() for n in datos.patrocinadores}
        orgs = db.scalars(select(Organizacion.id).where(func.lower(Organizacion.nombre).in_(nombres),
                                                        Organizacion.id != usuario.organizacion_id)).all()
        db.add_all(RetoPatrocinador(reto_id=reto.id, organizacion_id=o) for o in set(orgs))
    db.flush()
    return reto
