from uuid import UUID

from fastapi import APIRouter, HTTPException, status
from sqlalchemy import text
from sqlalchemy.exc import IntegrityError

from app.core.deps import DB, Admin
from app.models import Zona
from app.schemas.territorio import ZonaActualizar, ZonaCrear, ZonaSalida

router = APIRouter(prefix="/zonas", tags=["Zonas"])


def _desde_vista(db, zona_id: UUID) -> ZonaSalida:
    """Lee la zona desde v_zonas_publicas para incluir reducción y reportes de la semana."""
    fila = db.execute(text("select * from v_zonas_publicas where id = :id"), {"id": zona_id}).mappings().first()
    if fila is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "La zona no existe.")
    return ZonaSalida.model_validate(dict(fila))


@router.get("", response_model=list[ZonaSalida])
def listar(db: DB):
    """Mapa público: zonas activas ordenadas de nivel más crítico a más limpio."""
    filas = db.execute(
        text("select * from v_zonas_publicas order by nivel_actual desc nulls last, nombre")
    ).mappings()
    return [ZonaSalida.model_validate(dict(f)) for f in filas]


@router.post("", response_model=ZonaSalida, status_code=status.HTTP_201_CREATED)
def crear(datos: ZonaCrear, db: DB, _: Admin):
    """Agregar zona (admin). Arranca sin nivel y con kg actuales = línea base."""
    zona = Zona(**datos.model_dump(), kg_actuales=datos.kg_linea_base)
    db.add(zona)
    try:
        db.flush()
    except IntegrityError:
        raise HTTPException(status.HTTP_409_CONFLICT, "Ya existe una zona con ese nombre.") from None
    if not zona.activa:   # una zona desactivada ya no sale en la vista pública
        db.refresh(zona)
        return ZonaSalida.model_validate(zona, from_attributes=True)
    return _desde_vista(db, zona.id)


@router.patch("/{zona_id}", response_model=ZonaSalida)
def actualizar(zona_id: UUID, datos: ZonaActualizar, db: DB, _: Admin):
    zona = db.get(Zona, zona_id)
    if zona is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "La zona no existe.")
    for campo, valor in datos.model_dump(exclude_unset=True).items():
        setattr(zona, campo, valor)
    try:
        db.flush()
    except IntegrityError:
        raise HTTPException(status.HTTP_409_CONFLICT, "Ya existe una zona con ese nombre.") from None
    if not zona.activa:   # una zona desactivada ya no sale en la vista pública
        db.refresh(zona)
        return ZonaSalida.model_validate(zona, from_attributes=True)
    return _desde_vista(db, zona.id)


@router.get("/{zona_id}", response_model=ZonaSalida)
def detalle(zona_id: UUID, db: DB):
    return _desde_vista(db, zona_id)
