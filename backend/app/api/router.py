from fastapi import APIRouter

from app.api.routes import admin, auth, catalogos, lugares, reportes, zonas

api_router = APIRouter(prefix="/api/v1")
api_router.include_router(auth.router)
api_router.include_router(catalogos.router)
api_router.include_router(zonas.router)
api_router.include_router(reportes.router)
api_router.include_router(lugares.router)
api_router.include_router(admin.router)
