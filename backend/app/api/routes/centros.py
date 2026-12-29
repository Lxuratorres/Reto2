"""Centros de aprovechamiento: inscripción pública y ficha verificable."""

from decimal import Decimal
from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, File, Form, HTTPException, UploadFile, status
from pydantic import ValidationError

from app.core.deps import DB, Habilitado
from app.schemas.auth import Sesion
from app.schemas.centros import CentroInscripcion
from app.services import centros_service, documentos

router = APIRouter(prefix="/centros", tags=["Centros de aprovechamiento"])


@router.get("")
def aprobados(db: DB) -> list[dict]:
    """Centros aprobados, para que una persona recicladora elija el suyo."""
    return centros_service.aprobados(db)


# Es `def` (no async) a propósito: leer y guardar archivos no detiene a las demás peticiones
@router.post("/inscripcion", response_model=Sesion, status_code=status.HTTP_201_CREATED)
def inscribir(
    db: DB,
    nombre: Annotated[str, Form()],
    nit: Annotated[str, Form()],
    direccion: Annotated[str, Form()],
    horario: Annotated[str, Form()],
    materiales: Annotated[str, Form()],
    representante: Annotated[str, Form()],
    documento: Annotated[str, Form()],
    celular: Annotated[str, Form()],
    correo: Annotated[str, Form()],
    password: Annotated[str, Form()],
    acepta_terminos: Annotated[bool, Form()],
    rut: Annotated[UploadFile, File()],
    camara_comercio: Annotated[UploadFile, File()],
    cedula_representante: Annotated[UploadFile, File()],
    registro_eca: Annotated[UploadFile | None, File()] = None,
    uso_suelo: Annotated[UploadFile | None, File()] = None,
    calibracion_bascula: Annotated[UploadFile | None, File()] = None,
    latitud: Annotated[Decimal | None, Form()] = None,
    longitud: Annotated[Decimal | None, Form()] = None,
):
    """Crea el centro en estado pendiente. Entra a su panel, pero no opera hasta que el admin lo apruebe."""
    try:
        datos = CentroInscripcion(
            nombre=nombre, nit=nit, direccion=direccion, horario=horario, materiales=materiales,
            representante=representante, documento=documento, celular=celular, correo=correo, password=password,
            latitud=latitud, longitud=longitud, acepta_terminos=acepta_terminos)
    except ValidationError as e:
        error = e.errors()[0]
        mensaje = error["msg"].removeprefix("Value error, ") if error["type"] == "value_error" and error["loc"][0] != "correo" \
            else f"Revisa el campo {error['loc'][0]}."
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_CONTENT, mensaje) from None
    subidos = {"rut": rut, "camara_comercio": camara_comercio, "cedula_representante": cedula_representante,
               "registro_eca": registro_eca, "uso_suelo": uso_suelo, "calibracion_bascula": calibracion_bascula}
    archivos = {tipo: documentos.leer(a) for tipo, a in subidos.items() if a is not None and a.filename}
    return centros_service.inscribir(db, datos, archivos)


@router.get("/documentos/{documento_id}")
def documento(documento_id: UUID, db: DB, usuario: Habilitado):
    """Archivo de un documento. Solo el propio centro y el administrador."""
    return centros_service.descargar_documento(db, usuario, documento_id)


@router.get("/{codigo}")
def verificar(codigo: str, db: DB) -> dict:
    """Ficha pública: si el centro está validado, qué documentos presentó y su impacto. Ej.: /centros/CAP-0001"""
    return centros_service.verificacion(db, codigo)
