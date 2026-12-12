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

TIPOS_PERMITIDOS = {"image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/heic": "heic"}


def _ruta_nueva(carpeta: str, extension: str) -> str:
    hoy = datetime.now(UTC)
    return f"{carpeta}/{hoy:%Y/%m}/{uuid4()}.{extension}"


async def guardar_foto(archivo: UploadFile, carpeta: str) -> str:
    s = get_settings()
    extension = TIPOS_PERMITIDOS.get(archivo.content_type or "")
    if extension is None:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_CONTENT, "La foto debe ser JPG, PNG, WEBP o HEIC.")
    contenido = await archivo.read()
    if len(contenido) > s.foto_max_mb * 1024 * 1024:
        raise HTTPException(status.HTTP_413_CONTENT_TOO_LARGE, f"La foto supera {s.foto_max_mb} MB.")
    if not contenido:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_CONTENT, "La foto está vacía.")

    ruta = _ruta_nueva(carpeta, extension)
    if s.storage_backend == "supabase":
        await _subir_supabase(ruta, contenido, archivo.content_type or "application/octet-stream")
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
    headers = {"Authorization": f"Bearer {s.supabase_service_key}", "Content-Type": content_type}
    async with httpx.AsyncClient(timeout=30) as cliente:
        respuesta = await cliente.post(url, content=contenido, headers=headers)
    if respuesta.status_code >= 300:
        raise HTTPException(status.HTTP_502_BAD_GATEWAY, "No se pudo guardar la foto. Intenta de nuevo.")


def url_publica(ruta: str | None) -> str | None:
    """URL para mostrar la foto en el front. El bucket debe ser público para lectura."""
    if not ruta:
        return None
    s = get_settings()
    if s.storage_backend == "supabase" and s.supabase_url:
        return f"{s.supabase_url.rstrip('/')}/storage/v1/object/public/{s.supabase_bucket}/{ruta}"
    return f"/archivos/{ruta}"
