"""Guardado de fotos.

- local:    guarda en la carpeta `uploads/` y la API las sirve en /archivos (para desarrollo).
- supabase: sube al bucket de Supabase Storage con la service key (producción).

La base de datos solo guarda la ruta (p. ej. "reportes/2026/12/<uuid>.jpg").
"""

from datetime import UTC, datetime
from pathlib import Path
from uuid import uuid4

import httpx
from fastapi import HTTPException, UploadFile, status

from app.core.config import get_settings

# Formatos de cámara de Android, iPhone y de capturas de pantalla
TIPOS_PERMITIDOS = {
    "image/jpeg": "jpg",
    "image/jpg": "jpg",
    "image/pjpeg": "jpg",
    "image/png": "png",
    "image/webp": "webp",
    "image/heic": "heic",
    "image/heif": "heif",
    "image/avif": "avif",
    "image/gif": "gif",
}
EXTENSIONES = {"jpg": "jpg", "jpeg": "jpg", "png": "png", "webp": "webp", "heic": "heic", "heif": "heif",
               "avif": "avif", "gif": "gif"}
MIME_DE = {"jpg": "image/jpeg", "png": "image/png", "webp": "image/webp", "heic": "image/heic",
           "heif": "image/heif", "avif": "image/avif", "gif": "image/gif"}
FIRMAS = {b"\xff\xd8\xff": "jpg", b"\x89PNG": "png", b"GIF8": "gif", b"RIFF": "webp"}


def _extension(archivo: UploadFile, contenido: bytes) -> str | None:
    """Tipo de la foto. Algunos celulares no mandan el tipo: se mira el nombre y los primeros bytes."""
    if archivo.content_type in TIPOS_PERMITIDOS:
        return TIPOS_PERMITIDOS[archivo.content_type]
    nombre = (archivo.filename or "").rsplit(".", 1)
    if len(nombre) == 2 and nombre[1].lower() in EXTENSIONES:
        return EXTENSIONES[nombre[1].lower()]
    if contenido[4:12] in (b"ftypheic", b"ftypheix", b"ftypmif1", b"ftypavif"):
        return "heic"
    return next((ext for firma, ext in FIRMAS.items() if contenido.startswith(firma)), None)


def usa_supabase() -> bool:
    """Supabase solo si está configurado completo; si falta la llave, las fotos quedan en disco."""
    s = get_settings()
    return s.storage_backend == "supabase" and bool(s.supabase_url and s.supabase_service_key)


def _ruta_nueva(carpeta: str, extension: str) -> str:
    hoy = datetime.now(UTC)
    return f"{carpeta}/{hoy:%Y/%m}/{uuid4()}.{extension}"


async def guardar_foto(archivo: UploadFile, carpeta: str) -> str:
    s = get_settings()
    contenido = await archivo.read()
    extension = _extension(archivo, contenido)
    if extension is None:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_CONTENT, "Ese archivo no es una foto. Elige una imagen.")
    if len(contenido) > s.foto_max_mb * 1024 * 1024:
        raise HTTPException(status.HTTP_413_CONTENT_TOO_LARGE, f"La foto supera {s.foto_max_mb} MB.")
    if not contenido:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_CONTENT, "La foto está vacía.")

    ruta = _ruta_nueva(carpeta, extension)
    if usa_supabase():
        await _subir_supabase(ruta, contenido, MIME_DE[extension])
    else:
        destino = Path(s.storage_dir_local) / ruta
        destino.parent.mkdir(parents=True, exist_ok=True)
        destino.write_bytes(contenido)
    return ruta


async def _subir_supabase(ruta: str, contenido: bytes, content_type: str) -> None:
    s = get_settings()
    if not s.supabase_url or not s.supabase_service_key:
        raise RuntimeError("Faltan SUPABASE_URL y SUPABASE_SERVICE_KEY para guardar fotos en Supabase.")
    url = f"{s.supabase_url.rstrip('/')}/storage/v1/object/{s.supabase_bucket}/{ruta}"
    # apikey sirve para las llaves nuevas (sb_secret_...) y Authorization para la service_role clásica
    headers = {
        "apikey": s.supabase_service_key,
        "Authorization": f"Bearer {s.supabase_service_key}",
        "Content-Type": content_type,
        "Cache-Control": "max-age=31536000",
    }
    async with httpx.AsyncClient(timeout=30) as cliente:
        respuesta = await cliente.post(url, content=contenido, headers=headers)
    if respuesta.status_code >= 300:
        raise HTTPException(status.HTTP_502_BAD_GATEWAY, "No se pudo guardar la foto. Intenta de nuevo.")


def url_publica(ruta: str | None) -> str | None:
    """URL para mostrar la foto en el front. El bucket debe ser público para lectura."""
    if not ruta:
        return None
    s = get_settings()
    if usa_supabase():
        return f"{s.supabase_url.rstrip('/')}/storage/v1/object/public/{s.supabase_bucket}/{ruta}"
    return f"/archivos/{ruta}"
