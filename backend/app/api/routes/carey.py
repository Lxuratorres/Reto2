"""Carey, la asistente de la plataforma (IA)."""

from fastapi import APIRouter

from app.core.deps import DB, Habilitado
from app.schemas.operacion import CareyConsulta
from app.services import carey_service

router = APIRouter(prefix="/carey", tags=["Carey (IA)"])


@router.post("")
def consultar(datos: CareyConsulta, db: DB, usuario: Habilitado) -> dict:
    """Sin `consulta` da el mensaje proactivo al entrar al panel; con ella responde la pregunta.

    Responde solo con datos reales de la plataforma y según el rol de la sesión.
    """
    return carey_service.consultar(db, usuario, datos.consulta or None)
