"""Configuración de la aplicación, leída de variables de entorno o del archivo .env."""

from functools import lru_cache
from typing import Literal

from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")

    app_nombre: str = "Heroica Verde API"
    entorno: Literal["local", "pruebas", "produccion"] = "local"

    # postgresql+psycopg://usuario:clave@host:5432/base
    # En Supabase: Project Settings -> Database -> Connection string (URI), cambiando
    # "postgresql://" por "postgresql+psycopg://".
    database_url: str

    # JWT
    secret_key: str = Field(min_length=32)
    jwt_algoritmo: str = "HS256"
    token_minutos: int = 60 * 8            # sesión normal: un turno
    token_minutos_recordarme: int = 60 * 24 * 30

    # Orígenes del front que pueden llamar a la API (separados por coma)
    cors_origenes: str = "http://localhost:3000,http://localhost:5173"
    # Expresión regular opcional para aceptar varias direcciones del front (p. ej. las de Render)
    cors_regex: str | None = None

    # Fotos (reportes, báscula, rostro)
    storage_backend: Literal["local", "supabase"] = "local"
    storage_dir_local: str = "uploads"
    supabase_url: str | None = None
    supabase_service_key: str | None = None
    supabase_bucket: str = "heroica-verde"
    # Documentos de los centros y certificados: nunca son públicos, solo salen por la API con permiso
    supabase_bucket_privado: str = "heroica-verde-privado"
    storage_dir_privado: str = "uploads_privados"
    documento_max_mb: int = 10
    foto_max_mb: int = 10

    # Carey, la asistente (Gemini). Sin llave responde con un resumen armado con los datos reales.
    gemini_api_key: str | None = None
    gemini_modelo: str = "gemini-3.5-flash-lite"
    gemini_espera_ms: int = 20000

    @property
    def lista_cors(self) -> list[str]:
        return [o.strip() for o in self.cors_origenes.split(",") if o.strip()]


@lru_cache
def get_settings() -> Settings:
    return Settings()
