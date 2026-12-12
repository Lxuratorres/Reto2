"""Empresa aliada: beneficios, material listo para recoger y retos colectivos."""

from decimal import Decimal
from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, File, Form, UploadFile, status

from app.core.deps import DB, Empresa
from app.models.enums import Material
from app.schemas.operacion import BeneficioCrear, RetoCrear
from app.services import empresa_service
from app.services.storage import guardar_foto

router = APIRouter(prefix="/empresa", tags=["Empresa aliada"])


@router.get("/panel")
def panel(db: DB, usuario: Empresa) -> dict:
    """Resumen, beneficios, publicaciones de material y retos de la empresa."""
    return empresa_service.panel(db, usuario)


@router.post("/beneficios", status_code=status.HTTP_201_CREATED)
def crear_beneficio(datos: BeneficioCrear, db: DB, usuario: Empresa) -> dict:
    """Queda disponible de inmediato: el acopio lo ve y lo entrega a quien junte los kilos."""
    beneficio = empresa_service.crear_beneficio(db, usuario, datos)
    return {"id": beneficio.id, "nombre": beneficio.nombre}


@router.post("/material", status_code=status.HTTP_201_CREATED)
async def publicar_material(
    db: DB,
    usuario: Empresa,
    materiales: Annotated[list[Material], Form()],
    direccion: Annotated[str, Form(max_length=90)],
    horario: Annotated[str, Form(max_length=60)],
    kg: Annotated[Decimal | None, Form(ge=0, le=99999)] = None,
    bolsas: Annotated[int | None, Form(ge=0, le=9999)] = None,
    foto: Annotated[UploadFile | None, File()] = None,
) -> dict:
    """Aparece como punto limpio en el acopio. Lleva foto, por eso es multipart/form-data."""
    ruta = await guardar_foto(foto, "material") if foto is not None and foto.filename else None
    publicacion = empresa_service.publicar_material(
        db, usuario, materiales=materiales, kg=kg, bolsas=bolsas, direccion=direccion, horario=horario, foto_ruta=ruta
    )
    return {"id": publicacion.id, "estado": publicacion.estado.value}


@router.delete("/material/{publicacion_id}")
def retirar_material(publicacion_id: UUID, db: DB, usuario: Empresa) -> dict:
    publicacion = empresa_service.retirar_material(db, usuario, publicacion_id)
    return {"id": publicacion.id, "estado": publicacion.estado.value}


@router.post("/retos", status_code=status.HTTP_201_CREATED)
def crear_reto(datos: RetoCrear, db: DB, usuario: Empresa) -> dict:
    reto = empresa_service.crear_reto(db, usuario, datos)
    return {"id": reto.id, "nombre": reto.nombre}
