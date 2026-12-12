"""Empresa transformadora: lotes disponibles, pedidos, compras y recepción en planta."""

from uuid import UUID

from fastapi import APIRouter, status

from app.core.deps import DB, Transformadora
from app.schemas.operacion import PedidoCrear, RecepcionPlanta
from app.services import lotes_service

router = APIRouter(prefix="/transformadora", tags=["Transformadora"])


@router.get("/panel")
def panel(db: DB, usuario: Transformadora) -> dict:
    """Lotes publicados por los acopios, pedidos propios y cifras de compras."""
    return lotes_service.panel_transformadora(db, usuario)


@router.post("/pedidos", status_code=status.HTTP_201_CREATED)
def crear_pedido(datos: PedidoCrear, db: DB, usuario: Transformadora) -> dict:
    pedido = lotes_service.crear_pedido(db, usuario, datos)
    return {"id": pedido.id, "codigo": pedido.codigo, "estado": pedido.estado.value}


@router.post("/lotes/{lote_id}/reservar", status_code=status.HTTP_201_CREATED)
def reservar_lote(lote_id: UUID, db: DB, usuario: Transformadora) -> dict:
    """Aparta el lote completo. Devuelve el pedido que se crea."""
    pedido = lotes_service.reservar_lote(db, usuario, lote_id)
    return {"id": pedido.id, "codigo": pedido.codigo, "estado": pedido.estado.value}


@router.post("/pedidos/{pedido_id}/recibir")
def recibir(pedido_id: UUID, datos: RecepcionPlanta, db: DB, usuario: Transformadora) -> dict:
    """Recepción en planta: kilos que llegaron y kilos que sirvieron."""
    pedido = lotes_service.recibir_en_planta(db, usuario, pedido_id, datos)
    return {"id": pedido.id, "codigo": pedido.codigo, "estado": pedido.estado.value}
