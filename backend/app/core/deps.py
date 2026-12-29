"""Dependencias de FastAPI: base de datos, usuario autenticado y control por rol."""

from collections.abc import Callable
from typing import Annotated
from uuid import UUID

import jwt
from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import leer_token, version_password
from app.models import Usuario
from app.models.enums import RolUsuario

DB = Annotated[Session, Depends(get_db)]
_bearer = HTTPBearer(auto_error=False)


def usuario_actual(
    db: DB, credenciales: Annotated[HTTPAuthorizationCredentials | None, Depends(_bearer)]
) -> Usuario:
    no_autorizado = HTTPException(
        status.HTTP_401_UNAUTHORIZED, "Inicia sesión para continuar.", headers={"WWW-Authenticate": "Bearer"}
    )
    if credenciales is None:
        raise no_autorizado
    try:
        payload = leer_token(credenciales.credentials)
        usuario = db.get(Usuario, UUID(payload["sub"]))
    except (jwt.PyJWTError, KeyError, ValueError):
        raise no_autorizado from None
    if usuario is None or not usuario.activo:
        raise no_autorizado
    # Un token emitido antes del último cambio de contraseña ya no sirve
    if payload.get("pv", 0) != version_password(usuario.password_cambiada_en):
        raise no_autorizado
    return usuario


UsuarioActual = Annotated[Usuario, Depends(usuario_actual)]


def usuario_habilitado(usuario: UsuarioActual) -> Usuario:
    """Igual que usuario_actual, pero exige haber cambiado la contraseña temporal."""
    if usuario.debe_cambiar_password:
        raise HTTPException(
            status.HTTP_403_FORBIDDEN,
            "Debes cambiar tu contraseña temporal antes de continuar.",
            headers={"X-Accion-Requerida": "cambiar-password"},
        )
    return usuario


def requiere_rol(*roles: RolUsuario) -> Callable[[Usuario], Usuario]:
    """Uso: `usuario: Annotated[Usuario, Depends(requiere_rol(RolUsuario.admin))]`"""

    def verificar(usuario: Annotated[Usuario, Depends(usuario_habilitado)]) -> Usuario:
        if usuario.rol not in roles:
            raise HTTPException(status.HTTP_403_FORBIDDEN, "Tu perfil no tiene acceso a esta sección.")
        return usuario

    return verificar


Admin = Annotated[Usuario, Depends(requiere_rol(RolUsuario.admin))]
Comunidad = Annotated[Usuario, Depends(requiere_rol(RolUsuario.comunidad))]
# Centro de acopio en cualquier estado: puede ver su validación y subir documentos
CentroInscrito = Annotated[Usuario, Depends(requiere_rol(RolUsuario.acopio))]


def centro_aprobado(usuario: CentroInscrito) -> Usuario:
    """La operación (recicladores, sacos, pagos, lotes) solo se abre cuando el admin aprueba el centro."""
    if usuario.organizacion is None or usuario.organizacion.estado_validacion != "aprobado":
        raise HTTPException(
            status.HTTP_403_FORBIDDEN,
            "Tu centro todavía no está aprobado. Revisa el estado en Mi centro.",
            headers={"X-Accion-Requerida": "validacion-centro"},
        )
    return usuario


Acopio = Annotated[Usuario, Depends(centro_aprobado)]
RecicladorCuenta = Annotated[Usuario, Depends(requiere_rol(RolUsuario.reciclador))]
Empresa = Annotated[Usuario, Depends(requiere_rol(RolUsuario.empresa))]
Transformadora = Annotated[Usuario, Depends(requiere_rol(RolUsuario.transformadora))]
Alcaldia = Annotated[Usuario, Depends(requiere_rol(RolUsuario.alcaldia))]
Habilitado = Annotated[Usuario, Depends(usuario_habilitado)]
