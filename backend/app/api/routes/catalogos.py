"""Listas para los <select> del front."""

from fastapi import APIRouter
from sqlalchemy import select

from app.core.deps import DB
from app.models import Barrio
from app.models.enums import Material, OrigenMaterial, TipoBeneficio, TipoResiduo, TipoZona
from app.schemas.territorio import BarrioSalida

router = APIRouter(prefix="/catalogos", tags=["Catálogos"])

ETIQUETAS = {
    "residuos": {
        TipoResiduo.pet: "PET (botellas)",
        TipoResiduo.rigido: "Plástico rígido",
        TipoResiduo.empaques: "Bolsas y empaques",
        TipoResiduo.icopor: "Icopor",
        TipoResiduo.redes: "Redes y cuerdas",
    },
    "niveles": {1: "Limpia", 2: "Baja", 3: "Moderada", 4: "Alta", 5: "Crítica"},
    "tipos_zona": {
        TipoZona.playa: "Playa", TipoZona.cano: "Caño", TipoZona.canal: "Canal",
        TipoZona.barrio: "Barrio", TipoZona.muelle: "Muelle", TipoZona.turistica: "Turística",
    },
    "origenes": {
        OrigenMaterial.playa: "Playa", OrigenMaterial.cano_canal: "Caño o canal",
        OrigenMaterial.zona_turistica: "Zona turística", OrigenMaterial.hotel: "Hotel",
        OrigenMaterial.comercio: "Comercio",
    },
    "beneficios": {
        TipoBeneficio.alimentacion: "Alimentación", TipoBeneficio.dinero: "Dinero",
        TipoBeneficio.bono: "Bono", TipoBeneficio.ropa: "Ropa",
        TipoBeneficio.conectividad: "Conectividad", TipoBeneficio.datos_moviles: "Datos móviles",
        TipoBeneficio.salud: "Salud", TipoBeneficio.otro: "Otro",
    },
    "materiales": {m: m.value for m in Material},
}


@router.get("/barrios", response_model=list[BarrioSalida])
def barrios(db: DB):
    return db.scalars(select(Barrio).order_by(Barrio.nombre)).all()


@router.get("/opciones")
def opciones() -> dict[str, list[dict]]:
    """Valor (lo que se envía a la API) y etiqueta (lo que ve la persona) de cada lista."""
    return {
        nombre: [{"valor": str(valor), "etiqueta": etiqueta} for valor, etiqueta in valores.items()]
        for nombre, valores in ETIQUETAS.items()
    }
