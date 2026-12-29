from fastapi import APIRouter, status

from app.core.deps import DB, UsuarioActual
from app.schemas.centros import RegistroReciclador
from app.schemas.auth import CambioPassword, Login, RegistroComunidad, Sesion, UsuarioPublico
from app.services import auth_service, recicladores_service

router = APIRouter(prefix="/auth", tags=["Autenticación"])


@router.post("/registro", response_model=Sesion, status_code=status.HTTP_201_CREATED)
def registro(datos: RegistroComunidad, db: DB):
    """Crea una cuenta de comunidad y deja la sesión iniciada."""
    return auth_service.registrar_comunidad(db, datos)


@router.post("/registro-reciclador", response_model=Sesion, status_code=status.HTTP_201_CREATED)
def registro_reciclador(datos: RegistroReciclador, db: DB):
    """Registro individual de una persona recicladora, con o sin centro."""
    return recicladores_service.registrar(db, datos)


@router.post("/login", response_model=Sesion)
def login(datos: Login, db: DB):
    """Inicia sesión con correo o celular."""
    return auth_service.iniciar_sesion(db, datos)


@router.get("/yo", response_model=UsuarioPublico)
def yo(usuario: UsuarioActual):
    """Datos del usuario de la sesión actual."""
    return usuario


@router.post("/cambiar-password", response_model=Sesion)
def cambiar_password(datos: CambioPassword, db: DB, usuario: UsuarioActual):
    """Cambia la contraseña y devuelve un token nuevo (los anteriores dejan de servir)."""
    return auth_service.cambiar_password(db, usuario, datos)
