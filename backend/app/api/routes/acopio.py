"""Centro de acopio: recicladores, grupos, sacos, recepción de material, lotes y cartelera."""

from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, File, Form, HTTPException, UploadFile, status
from pydantic import TypeAdapter, ValidationError

from app.core.deps import DB, Acopio
from app.models.enums import Grado, OrigenMaterial
from app.schemas.operacion import CambioGrupo, GrupoCrear, LineaPeso, LoteCrear, SacoEntregar
from app.services import acopio_service, lotes_service
from app.services.storage import guardar_foto

router = APIRouter(prefix="/acopio", tags=["Acopio"])
_lineas = TypeAdapter(list[LineaPeso])


@router.get("/panel")
def panel(db: DB, usuario: Acopio) -> dict:
    """Todo lo que muestran las pantallas del acopio: personas, grupos, sacos, cifras del día, inventario y lotes."""
    return acopio_service.panel(db, usuario)


@router.get("/cartelera")
def cartelera(db: DB, _: Acopio) -> dict:
    """A dónde conviene ir hoy: zonas por nivel, bono y material limpio para recoger."""
    return acopio_service.cartelera(db)


# ---- Recicladores y grupos ------------------------------------------------------
@router.post("/recicladores", status_code=status.HTTP_201_CREATED)
async def registrar_reciclador(
    db: DB,
    usuario: Acopio,
    nombre: Annotated[str, Form(min_length=2, max_length=60)],
    carnet: Annotated[str, Form(description="Código del carnet nuevo, p. ej. ID-REC-201")],
    documento: Annotated[str | None, Form()] = None,
    telefono: Annotated[str | None, Form(description="Celular de un familiar")] = None,
    foto: Annotated[UploadFile | None, File(description="Foto del rostro")] = None,
) -> dict:
    ruta = await guardar_foto(foto, "recicladores") if foto is not None and foto.filename else None
    reciclador = acopio_service.registrar_reciclador(
        db, usuario, nombre=nombre, carnet=carnet, documento=documento, telefono=telefono, foto_ruta=ruta
    )
    return {"id": reciclador.id, "nombre": reciclador.nombre, "carnet": carnet.strip().upper()}


@router.put("/recicladores/{carnet}/grupo")
def cambiar_grupo(carnet: str, datos: CambioGrupo, db: DB, usuario: Acopio) -> dict:
    reciclador = acopio_service.cambiar_grupo(db, usuario, carnet, datos.grupo_id)
    return {"carnet": carnet.upper(), "grupo_id": reciclador.grupo_id}


@router.post("/recicladores/{carnet}/beneficios/{beneficio_id}", status_code=status.HTTP_201_CREATED)
def entregar_beneficio(carnet: str, beneficio_id: UUID, db: DB, usuario: Acopio) -> dict:
    """Entrega un beneficio que la persona ya se ganó con sus kilos."""
    return acopio_service.entregar_beneficio(db, usuario, carnet, beneficio_id)


@router.post("/grupos", status_code=status.HTTP_201_CREATED)
def crear_grupo(datos: GrupoCrear, db: DB, usuario: Acopio) -> dict:
    grupo = acopio_service.crear_grupo(db, usuario, datos)
    return {"id": grupo.id, "nombre": grupo.nombre}


@router.post("/grupos/{grupo_id}/retos/{reto_id}", status_code=status.HTTP_201_CREATED)
def inscribir_en_reto(grupo_id: UUID, reto_id: UUID, db: DB, usuario: Acopio) -> dict:
    inscripcion = acopio_service.inscribir_en_reto(db, usuario, grupo_id, reto_id)
    return {"grupo_id": grupo_id, "reto_id": reto_id, "inscrito_en": inscripcion.inscrito_en}


# ---- Sacos y material -----------------------------------------------------------
@router.post("/sacos/entregar", status_code=status.HTTP_201_CREATED)
def entregar_saco(datos: SacoEntregar, db: DB, usuario: Acopio) -> dict:
    """La persona sale a recolectar con un saco y un destino."""
    salida = acopio_service.entregar_saco(db, usuario, carnet=datos.carnet, saco=datos.saco,
                                          zona_id=datos.zona_id, publicacion_id=datos.publicacion_id)
    return {"id": salida.id, "saco": datos.saco.upper(), "carnet": datos.carnet.upper()}


@router.post("/entregas", status_code=status.HTTP_201_CREATED)
async def recibir_material(
    db: DB,
    usuario: Acopio,
    saco: Annotated[str, Form(description="Código del saco que llegó")],
    origen: Annotated[OrigenMaterial, Form()],
    grado: Annotated[Grado, Form()],
    lineas: Annotated[str, Form(description='JSON: [{"material":"PET","kg":4.5,"aceptado":true}]')],
    beneficios: Annotated[list[UUID] | None, Form(description="Beneficios que se entregan ahora")] = None,
    foto: Annotated[UploadFile | None, File(description="Foto de la báscula")] = None,
) -> dict:
    """Recibe el saco: pesa, paga (precio por kg + bono de zona) y suma a beneficios, retos e inventario.

    Se envía como multipart/form-data porque puede llevar la foto de la báscula.
    """
    try:
        pesos = _lineas.validate_json(lineas)
    except ValidationError:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_CONTENT, "Revisa los kilos de cada plástico.") from None
    ruta = await guardar_foto(foto, "basculas") if foto is not None and foto.filename else None
    return acopio_service.recibir_material(db, usuario, saco=saco, origen=origen, grado=grado, lineas=pesos,
                                           beneficios=beneficios or [], foto_ruta=ruta)


# ---- Lotes y pedidos --------------------------------------------------------------
@router.post("/lotes", status_code=status.HTTP_201_CREATED)
def crear_lote(datos: LoteCrear, db: DB, usuario: Acopio) -> dict:
    lote = lotes_service.crear_lote(db, usuario, material=datos.material, grado=datos.grado,
                                    pedido_id=datos.pedido_id)
    return {"id": lote.id, "codigo": lote.codigo, "kg": float(lote.kg), "estado": lote.estado.value}


@router.post("/pedidos/{pedido_id}/preparar")
def preparar_pedido(pedido_id: UUID, db: DB, usuario: Acopio) -> dict:
    pedido = lotes_service.preparar_pedido(db, usuario, pedido_id)
    return {"id": pedido.id, "codigo": pedido.codigo, "estado": pedido.estado.value}


@router.post("/lotes/{lote_id}/despachar")
def despachar_lote(lote_id: UUID, db: DB, usuario: Acopio) -> dict:
    """El lote reservado sale hacia la planta de la transformadora."""
    lote = lotes_service.despachar_lote(db, usuario, lote_id)
    return {"id": lote.id, "codigo": lote.codigo, "estado": lote.estado.value}
