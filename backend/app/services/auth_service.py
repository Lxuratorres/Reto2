"""Registro, inicio de sesión, contraseñas y creación de usuarios internos.

Seguridad de esta parte:
- Contraseñas con bcrypt; nunca se guardan ni se devuelven en texto.
- El registro público SIEMPRE crea rol comunidad (aunque el front mande otro rol).
- Login: mismo mensaje si el usuario no existe o la clave está mal.
- 5 intentos fallidos seguidos bloquean la cuenta 15 minutos.
- Las cuentas que crea el admin deben cambiar la contraseña temporal al entrar.
- Al cambiar la contraseña, los tokens emitidos antes dejan de servir.
"""

from datetime import UTC, datetime, timedelta

from fastapi import HTTPException, status
from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session

from app.core.security import crear_token, hashear_password, verificar_password, version_password
from app.models import Barrio, Organizacion, Usuario
from app.models.enums import RolUsuario, TipoOrganizacion
from app.schemas.auth import CambioPassword, Login, RegistroComunidad, Sesion, UsuarioInternoCrear, UsuarioPublico

MAX_INTENTOS = 5
MINUTOS_BLOQUEO = 15

# Pantalla a la que llega cada rol: igual que startPages de src/data/cuentas.js del front
PAGINA_INICIO = {
    RolUsuario.admin: "admin/resumen",
    RolUsuario.acopio: "acopio/inicio",
    RolUsuario.empresa: "empresa/resumen",
    RolUsuario.transformadora: "transformadora/resumen",
    RolUsuario.alcaldia: "alcaldia/resumen",
    RolUsuario.comunidad: "comunidad/reportar",
    RolUsuario.reciclador: "reciclador/resumen",
}

# Qué tipo de organización exige cada rol interno
ORGANIZACION_DEL_ROL = {
    RolUsuario.acopio: TipoOrganizacion.acopio,
    RolUsuario.empresa: TipoOrganizacion.empresa_aliada,
    RolUsuario.transformadora: TipoOrganizacion.transformadora,
    RolUsuario.alcaldia: TipoOrganizacion.alcaldia,
}


def _ahora() -> datetime:
    return datetime.now(UTC)


def _verificar_duplicados(db: Session, documento: str, celular: str, correo: str | None) -> None:
    condiciones = [Usuario.documento == documento, Usuario.celular == celular]
    if correo:
        condiciones.append(Usuario.correo == correo)
    existente = db.scalar(select(Usuario).where(or_(*condiciones)))
    if existente is None:
        return
    if existente.documento == documento:
        campo = "documento"
    elif existente.celular == celular:
        campo = "celular"
    else:
        campo = "correo"
    raise HTTPException(status.HTTP_409_CONFLICT, f"Ya existe una cuenta con ese {campo}.")


def _sesion(usuario: Usuario, recordarme: bool) -> Sesion:
    token, segundos = crear_token(
        usuario.id, usuario.rol.value, recordarme, version_password(usuario.password_cambiada_en)
    )
    return Sesion(
        access_token=token,
        expira_en=segundos,
        pagina_inicio=PAGINA_INICIO[usuario.rol],
        usuario=UsuarioPublico.model_validate(usuario),
    )


def _buscar_barrio(db: Session, datos: RegistroComunidad) -> Barrio:
    if datos.barrio_id is not None:
        barrio = db.get(Barrio, datos.barrio_id)
    else:
        nombre = datos.barrio.strip()
        barrio = db.scalar(select(Barrio).where(func.lower(Barrio.nombre) == nombre.lower()))
    if barrio is None:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_CONTENT, "Selecciona un barrio o zona válido.")
    return barrio


def registrar_comunidad(db: Session, datos: RegistroComunidad) -> Sesion:
    barrio = _buscar_barrio(db, datos)
    correo = str(datos.correo).lower() if datos.correo else None
    _verificar_duplicados(db, datos.documento, datos.celular, correo)

    usuario = Usuario(
        nombre=datos.nombre,
        documento=datos.documento,
        celular=datos.celular,
        correo=correo,
        password_hash=hashear_password(datos.password),
        rol=RolUsuario.comunidad,
        barrio_id=barrio.id,
        acepto_terminos_en=_ahora(),
        ultimo_ingreso_en=_ahora(),
    )
    db.add(usuario)
    db.flush()
    db.refresh(usuario)
    return _sesion(usuario, recordarme=False)


def iniciar_sesion(db: Session, datos: Login) -> Sesion:
    identificador = datos.usuario.strip().lower()
    if "@" in identificador:
        condicion = Usuario.correo == identificador
    else:
        condicion = Usuario.celular == "".join(c for c in identificador if c.isdigit())
    # with_for_update: dos intentos simultáneos no se saltan el contador
    usuario = db.scalar(select(Usuario).where(condicion).with_for_update(of=Usuario))

    credenciales_malas = HTTPException(status.HTTP_401_UNAUTHORIZED, "Correo, celular o contraseña incorrectos.")
    if usuario is None:
        verificar_password(datos.password, _HASH_FALSO)   # mismo tiempo de respuesta que si existiera
        raise credenciales_malas

    if usuario.bloqueado_hasta and usuario.bloqueado_hasta > _ahora():
        minutos = max(1, round((usuario.bloqueado_hasta - _ahora()).total_seconds() / 60))
        raise HTTPException(
            status.HTTP_429_TOO_MANY_REQUESTS,
            f"Demasiados intentos. Intenta de nuevo en {minutos} min.",
        )

    if not verificar_password(datos.password, usuario.password_hash):
        usuario.intentos_fallidos += 1
        if usuario.intentos_fallidos >= MAX_INTENTOS:
            usuario.bloqueado_hasta = _ahora() + timedelta(minutes=MINUTOS_BLOQUEO)
            usuario.intentos_fallidos = 0
        db.commit()   # el contador debe quedar guardado aunque respondamos con error
        raise credenciales_malas

    if not usuario.activo:
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Tu cuenta está desactivada. Contacta al administrador.")

    usuario.intentos_fallidos = 0
    usuario.bloqueado_hasta = None
    usuario.ultimo_ingreso_en = _ahora()
    return _sesion(usuario, datos.recordarme)


def cambiar_password(db: Session, usuario: Usuario, datos: CambioPassword) -> Sesion:
    if not verificar_password(datos.password_actual, usuario.password_hash):
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_CONTENT, "La contraseña actual no es correcta.")
    usuario.password_hash = hashear_password(datos.password_nueva)
    usuario.debe_cambiar_password = False
    usuario.password_cambiada_en = _ahora()
    db.flush()
    return _sesion(usuario, recordarme=False)   # token nuevo; los anteriores quedan inválidos


def restablecer_password(db: Session, usuario: Usuario, password_temporal: str) -> Usuario:
    usuario.password_hash = hashear_password(password_temporal)
    usuario.debe_cambiar_password = True
    usuario.password_cambiada_en = _ahora()
    usuario.intentos_fallidos = 0
    usuario.bloqueado_hasta = None
    db.flush()
    return usuario


def crear_usuario_interno(db: Session, datos: UsuarioInternoCrear, admin: Usuario) -> Usuario:
    if datos.rol in ORGANIZACION_DEL_ROL:
        organizacion = db.get(Organizacion, datos.organizacion_id)
        if organizacion is None:
            raise HTTPException(status.HTTP_404_NOT_FOUND, "La organización no existe.")
        if not organizacion.activa:
            raise HTTPException(status.HTTP_422_UNPROCESSABLE_CONTENT, "La organización está desactivada.")
        if organizacion.tipo != ORGANIZACION_DEL_ROL[datos.rol]:
            raise HTTPException(
                status.HTTP_422_UNPROCESSABLE_CONTENT,
                f"Un usuario {datos.rol.value} debe pertenecer a una organización tipo "
                f"{ORGANIZACION_DEL_ROL[datos.rol].value}.",
            )
    correo = str(datos.correo).lower()
    _verificar_duplicados(db, datos.documento, datos.celular, correo)

    usuario = Usuario(
        nombre=datos.nombre,
        documento=datos.documento,
        celular=datos.celular,
        correo=correo,
        password_hash=hashear_password(datos.password),
        rol=datos.rol,
        organizacion_id=datos.organizacion_id if datos.rol != RolUsuario.admin else None,
        creado_por=admin.id,
        debe_cambiar_password=True,
    )
    db.add(usuario)
    db.flush()
    db.refresh(usuario)
    return usuario


_HASH_FALSO = hashear_password("contraseña-que-nadie-usa")
