"""Punto de entrada: `uvicorn app.main:app --reload`. Documentación interactiva en /docs."""

from pathlib import Path

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from sqlalchemy import text

from app.api.router import api_router
from app.core.config import get_settings
from app.core.database import engine
from app.core.migraciones import aplicar_pendientes
from app.services.storage import usa_supabase

settings = get_settings()

app = FastAPI(
    title=settings.app_nombre,
    version="0.4.0",   # 0.4: acopio, empresa aliada, lotes, transformadora, alcaldía, beneficios y Carey
    description="Backend de Heroica Verde · CODNOVA · Reto 2 «Reciclo y gano».",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.lista_cors,
    allow_origin_regex=settings.cors_regex,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(api_router)
aplicar_pendientes()

if not usa_supabase():
    Path(settings.storage_dir_local).mkdir(parents=True, exist_ok=True)
    app.mount("/archivos", StaticFiles(directory=settings.storage_dir_local), name="archivos")


@app.get("/health", tags=["Sistema"])
def health() -> dict:
    with engine.connect() as conexion:
        conexion.execute(text("select 1"))
    return {"estado": "ok", "base_de_datos": "ok", "version": app.version}
