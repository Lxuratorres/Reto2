"""Archivos privados: documentos de los centros y certificados de los lotes.

A diferencia de las fotos (storage.py), aquí no hay dirección pública: tienen cédulas, RUT y firmas.
Se descargan únicamente por la API, que primero revisa quién los pide.
"""

import hashlib
from dataclasses import dataclass
from datetime import UTC, datetime
from pathlib import Path
from uuid import uuid4

import httpx
from fastapi import HTTPException, Response, UploadFile, status

from app.core.config import get_settings
from app.services.storage import usa_supabase

# Se mira el contenido, no el nombre: así un archivo renombrado no pasa
FIRMAS = {b"%PDF-": ("pdf", "application/pdf"), b"\xff\xd8\xff": ("jpg", "image/jpeg"), b"\x89PNG": ("png", "image/png")}
MIME = {ext: mime for ext, mime in FIRMAS.values()}


@dataclass
class ArchivoLeido:
    contenido: bytes
    extension: str
    nombre: str

    @property
    def huella(self) -> str:
        return hashlib.sha256(self.contenido).hexdigest()


def leer(archivo: UploadFile) -> ArchivoLeido:
    """Lee y revisa el archivo antes de guardar nada."""
    maximo = get_settings().documento_max_mb
    nombre = Path((archivo.filename or "documento").replace("\\", "/")).name[-120:]
    contenido = archivo.file.read(maximo * 1024 * 1024 + 1)
    if len(contenido) > maximo * 1024 * 1024:
        raise HTTPException(status.HTTP_413_CONTENT_TOO_LARGE, f"{nombre} supera {maximo} MB.")
    extension = next((ext for firma, (ext, _) in FIRMAS.items() if contenido.startswith(firma)), None)
    if extension is None:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_CONTENT, f"{nombre} debe ser PDF, JPG o PNG.")
    return ArchivoLeido(contenido, extension, nombre)


def _headers() -> dict[str, str]:
    llave = get_settings().supabase_service_key
    return {"apikey": llave, "Authorization": f"Bearer {llave}"}


def _base() -> str:
    return f"{get_settings().supabase_url.rstrip('/')}/storage/v1"


def guardar(archivo: ArchivoLeido, carpeta: str) -> str:
    s = get_settings()
    ruta = f"{carpeta}/{datetime.now(UTC):%Y/%m}/{uuid4()}.{archivo.extension}"
    if not usa_supabase():
        destino = Path(s.storage_dir_privado) / ruta
        destino.parent.mkdir(parents=True, exist_ok=True)
        destino.write_bytes(archivo.contenido)
        return ruta

    bucket = s.supabase_bucket_privado
    with httpx.Client(timeout=30, headers=_headers()) as cliente:
        def subir() -> httpx.Response:
            return cliente.post(f"{_base()}/object/{bucket}/{ruta}", content=archivo.contenido,
                                headers={"Content-Type": MIME[archivo.extension]})

        respuesta = subir()
        if respuesta.status_code >= 300:   # la primera vez el bucket privado no existe: se crea y se reintenta
            cliente.post(f"{_base()}/bucket", json={"id": bucket, "name": bucket, "public": False})
            respuesta = subir()
    if respuesta.status_code >= 300:
        raise HTTPException(status.HTTP_502_BAD_GATEWAY, "No se pudo guardar el documento. Intenta de nuevo.")
    return ruta


def descargar(ruta: str, nombre: str) -> Response:
    s = get_settings()
    if usa_supabase():
        with httpx.Client(timeout=30, headers=_headers()) as cliente:
            respuesta = cliente.get(f"{_base()}/object/{s.supabase_bucket_privado}/{ruta}")
        contenido = respuesta.content if respuesta.status_code == 200 else None
    else:
        archivo = Path(s.storage_dir_privado) / ruta
        contenido = archivo.read_bytes() if archivo.is_file() else None
    if contenido is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "No encontramos ese archivo.")
    limpio = "".join(c if c.isascii() and (c.isalnum() or c in "._- ") else "_" for c in nombre)
    return Response(contenido, media_type=MIME.get(ruta.rsplit(".", 1)[-1], "application/octet-stream"),
                    headers={"Content-Disposition": f'inline; filename="{limpio}"',
                             "X-Content-Type-Options": "nosniff", "Cache-Control": "private, no-store"})
