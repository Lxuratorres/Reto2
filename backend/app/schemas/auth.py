"""Entradas y salidas de registro, inicio de sesión y gestión de usuarios."""

import re
from datetime import datetime
from typing import Annotated
from uuid import UUID

from pydantic import BaseModel, ConfigDict, EmailStr, Field, StringConstraints, field_validator, model_validator

from app.models.enums import RolUsuario

Texto = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1)]


def _solo_digitos(valor: str) -> str:
    return re.sub(r"\D", "", valor)


class RegistroComunidad(BaseModel):
    """Formulario "Crea tu cuenta" (pestaña Comunidad)."""

    nombre: Annotated[str, StringConstraints(strip_whitespace=True, min_length=3, max_length=120)]
    documento: str = Field(description="Cédula, con o sin puntos")
    celular: str = Field(description="10 dígitos, con o sin espacios")
    correo: EmailStr | None = None
    barrio_id: int | None = Field(default=None, description="Id del barrio (GET /catalogos/barrios)")
    barrio: str | None = Field(default=None, description="O el nombre del barrio, como lo manda el front")
    password: str = Field(min_length=8, max_length=72)
    acepta_terminos: bool

    @model_validator(mode="after")
    def validar_barrio(self):
        if self.barrio_id is None and not (self.barrio or "").strip():
            raise ValueError("Selecciona un barrio o zona.")
        return self

    @field_validator("documento")
    @classmethod
    def validar_documento(cls, v: str) -> str:
        v = _solo_digitos(v)
        if not 6 <= len(v) <= 10:
            raise ValueError("La cédula debe tener entre 6 y 10 dígitos.")
        return v

    @field_validator("celular")
    @classmethod
    def validar_celular(cls, v: str) -> str:
        v = _solo_digitos(v)
        if len(v) != 10:
            raise ValueError("Escribe un celular de 10 dígitos.")
        return v

    @field_validator("acepta_terminos")
    @classmethod
    def validar_terminos(cls, v: bool) -> bool:
        if not v:
            raise ValueError("Debes aceptar los términos y la política de tratamiento de datos.")
        return v


class Login(BaseModel):
    """Formulario "Bienvenido de nuevo"."""

    usuario: Texto = Field(description="Correo o celular")
    password: str
    recordarme: bool = False


class OrganizacionResumen(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: UUID
    nombre: str
    tipo: str


class UsuarioPublico(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: UUID
    nombre: str
    documento: str
    celular: str
    correo: str | None
    rol: RolUsuario
    barrio_id: int | None
    organizacion: OrganizacionResumen | None
    activo: bool
    debe_cambiar_password: bool
    creado_en: datetime


class Sesion(BaseModel):
    access_token: str
    token_type: str = "bearer"
    expira_en: int = Field(description="Segundos de validez del token")
    pagina_inicio: str = Field(description="Ruta a la que el front debe enviar al usuario")
    usuario: UsuarioPublico


class UsuarioInternoCrear(BaseModel):
    """El administrador crea las cuentas de acopio, empresas, transformadoras, alcaldía y otros admin."""

    nombre: Annotated[str, StringConstraints(strip_whitespace=True, min_length=3, max_length=120)]
    documento: str
    celular: str
    correo: EmailStr
    password: str = Field(min_length=8, max_length=72)
    rol: RolUsuario
    organizacion_id: UUID | None = None

    @field_validator("documento")
    @classmethod
    def validar_documento(cls, v: str) -> str:
        v = _solo_digitos(v)
        if not 6 <= len(v) <= 10:
            raise ValueError("El documento (cédula o NIT) debe tener entre 6 y 10 dígitos.")
        return v

    @field_validator("celular")
    @classmethod
    def validar_celular(cls, v: str) -> str:
        v = _solo_digitos(v)
        if len(v) != 10:
            raise ValueError("Escribe un celular de 10 dígitos.")
        return v

    @model_validator(mode="after")
    def validar_rol(self):
        if self.rol in (RolUsuario.comunidad, RolUsuario.reciclador):
            raise ValueError("Las cuentas de comunidad y de recicladores se crean desde el registro público.")
        if self.rol != RolUsuario.admin and self.organizacion_id is None:
            raise ValueError("Este rol necesita una organización.")
        return self


class CambioPassword(BaseModel):
    password_actual: str
    password_nueva: str = Field(min_length=8, max_length=72)

    @model_validator(mode="after")
    def distinta(self):
        if self.password_actual == self.password_nueva:
            raise ValueError("La contraseña nueva debe ser distinta a la actual.")
        return self


class PasswordTemporal(BaseModel):
    """El admin restablece la contraseña; el usuario deberá cambiarla al entrar."""

    password_temporal: str = Field(min_length=8, max_length=72)
