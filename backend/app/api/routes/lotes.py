"""Historial público del QR de un lote (no pide sesión: cualquiera que lea el código lo ve)."""

from fastapi import APIRouter

from app.core.deps import DB
from app.services import lotes_service

router = APIRouter(prefix="/lotes", tags=["Trazabilidad"])


@router.get("/{codigo}")
def historial(codigo: str, db: DB) -> dict:
    """De dónde salió el material, quién lo verificó y a dónde llegó. Ej.: /lotes/HV-24031"""
    return lotes_service.historial(db, codigo)
