"""Contraseñas (bcrypt) y tokens de sesión (JWT)."""

from datetime import UTC, datetime, timedelta
from uuid import UUID

import bcrypt
import jwt

from app.core.config import get_settings


def hashear_password(password: str) -> str:
    return bcrypt.hashpw(password.encode(), bcrypt.gensalt()).decode()


def verificar_password(password: str, password_hash: str) -> bool:
    return bcrypt.checkpw(password.encode(), password_hash.encode())


def version_password(cambiada_en: datetime | None) -> int:
    """Número que cambia cada vez que se cambia la contraseña (milisegundos del último cambio)."""
    return int(cambiada_en.timestamp() * 1000) if cambiada_en else 0


def crear_token(usuario_id: UUID, rol: str, recordarme: bool = False, version: int = 0) -> tuple[str, int]:
    """Devuelve el token y cuántos segundos dura. `version` ata el token a la contraseña actual."""
    s = get_settings()
    minutos = s.token_minutos_recordarme if recordarme else s.token_minutos
    ahora = datetime.now(UTC)
    payload = {"sub": str(usuario_id), "rol": rol, "pv": version, "iat": ahora,
               "exp": ahora + timedelta(minutes=minutos)}
    return jwt.encode(payload, s.secret_key, algorithm=s.jwt_algoritmo), minutos * 60


def leer_token(token: str) -> dict:
    """Lanza jwt.PyJWTError si el token es inválido o venció."""
    s = get_settings()
    return jwt.decode(token, s.secret_key, algorithms=[s.jwt_algoritmo])
