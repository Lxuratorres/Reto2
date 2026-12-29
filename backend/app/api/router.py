from fastapi import APIRouter

from app.api.routes import (
    acopio, admin, alcaldia, auth, carey, catalogos, centros, comunidad, empresa, lotes, lugares, reciclador, reportes,
    transformadora, zonas,
)

api_router = APIRouter(prefix="/api/v1")
api_router.include_router(auth.router)
api_router.include_router(catalogos.router)
api_router.include_router(zonas.router)
api_router.include_router(reportes.router)
api_router.include_router(lugares.router)
api_router.include_router(admin.router)
api_router.include_router(comunidad.router)
api_router.include_router(acopio.router)
api_router.include_router(empresa.router)
api_router.include_router(transformadora.router)
api_router.include_router(alcaldia.router)
api_router.include_router(lotes.router)
api_router.include_router(carey.router)
api_router.include_router(centros.router)
api_router.include_router(reciclador.router)
