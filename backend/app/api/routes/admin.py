"""Panel de administración: reportes pendientes, usuarios internos, organizaciones y precios."""

from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, File, Form, HTTPException, UploadFile, status
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError

from app.core.deps import DB, Admin
from app.models import Organizacion, Parametro, PrecioMaterial, Usuario
from app.models.enums import Grado, RolUsuario
from app.schemas.auth import PasswordTemporal, UsuarioInternoCrear, UsuarioPublico
from app.schemas.precios import PrecioFila, TablaPrecios
from app.schemas.reportes import Rechazo, ReporteSalida, VueloSalida
from app.schemas.territorio import OrganizacionActualizar, OrganizacionCrear, OrganizacionSalida
from app.models import CodigoQR
from app.models.enums import TipoCodigoQR
from app.schemas.centros import DecisionCentro
from app.schemas.codigos import CambioEstado, CodigoSalida, GenerarCodigos
from app.services import auth_service, centros_service, codigos_service, reportes_service
from app.services.storage import guardar_foto

MAX_FOTOS_VUELO = 10

router = APIRouter(prefix="/admin", tags=["Administración"])


# ---- Reportes ----------------------------------------------------------------
@router.get("/reportes/pendientes", response_model=list[ReporteSalida])
def reportes_pendientes(db: DB, _: Admin):
    return [reportes_service.a_salida(r) for r in reportes_service.pendientes(db)]


@router.get("/reportes/conteo")
def reportes_conteo(db: DB, _: Admin) -> list[dict]:
    return reportes_service.conteo_por_fuente(db)


@router.post("/reportes/{reporte_id}/validar", response_model=ReporteSalida)
def validar_reporte(reporte_id: UUID, db: DB, admin: Admin):
    return reportes_service.a_salida(reportes_service.validar(db, reporte_id, admin))


@router.post("/reportes/{reporte_id}/rechazar", response_model=ReporteSalida)
def rechazar_reporte(reporte_id: UUID, datos: Rechazo, db: DB, admin: Admin):
    return reportes_service.a_salida(reportes_service.rechazar(db, reporte_id, admin, datos.motivo))


# ---- Imágenes de dron -------------------------------------------------------------
@router.get("/vuelos", response_model=list[VueloSalida])
def listar_vuelos(db: DB, _: Admin):
    return reportes_service.listar_vuelos(db)


@router.post("/vuelos", response_model=VueloSalida, status_code=status.HTTP_201_CREATED)
async def crear_vuelo(
    db: DB,
    admin: Admin,
    zona_id: Annotated[UUID, Form()],
    nivel: Annotated[int, Form(ge=1, le=5)],
    fotos: Annotated[list[UploadFile], File(description="Una o varias imágenes del vuelo")],
):
    """Carga un vuelo. Crea un reporte de fuente dron que queda en Reportes pendientes."""
    if not 1 <= len(fotos) <= MAX_FOTOS_VUELO:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_CONTENT, f"Carga entre 1 y {MAX_FOTOS_VUELO} imágenes.")
    rutas = [await guardar_foto(f, "dron") for f in fotos]
    vuelo = reportes_service.crear_vuelo(db, admin, zona_id=zona_id, nivel=nivel, rutas_fotos=rutas)
    return next(v for v in reportes_service.listar_vuelos(db) if v["id"] == vuelo.id)


# ---- Centros de aprovechamiento --------------------------------------------------
@router.get("/centros")
def listar_centros(db: DB, _: Admin) -> list[dict]:
    """Centros inscritos con sus documentos; primero los que esperan revisión."""
    return centros_service.listar(db)


@router.post("/centros/{centro_id}/decision")
def decidir_centro(centro_id: UUID, datos: DecisionCentro, db: DB, admin: Admin) -> dict:
    return centros_service.decidir(db, admin, centro_id, datos.aprobar, datos.motivo)


# ---- Organizaciones y usuarios internos ---------------------------------------
@router.get("/organizaciones", response_model=list[OrganizacionSalida])
def listar_organizaciones(db: DB, _: Admin):
    return db.scalars(select(Organizacion).order_by(Organizacion.tipo, Organizacion.nombre)).all()


@router.post("/organizaciones", response_model=OrganizacionSalida, status_code=status.HTTP_201_CREATED)
def crear_organizacion(datos: OrganizacionCrear, db: DB, _: Admin):
    organizacion = Organizacion(**datos.model_dump())
    db.add(organizacion)
    try:
        db.flush()
    except IntegrityError:
        raise HTTPException(status.HTTP_409_CONFLICT, "Ya existe una organización con ese NIT.") from None
    db.refresh(organizacion)
    return organizacion


@router.patch("/organizaciones/{organizacion_id}", response_model=OrganizacionSalida)
def actualizar_organizacion(organizacion_id: UUID, datos: OrganizacionActualizar, db: DB, _: Admin):
    """Editar o desactivar. Al desactivarla, sus usuarios también quedan desactivados."""
    organizacion = db.get(Organizacion, organizacion_id)
    if organizacion is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "La organización no existe.")
    for campo, valor in datos.model_dump(exclude_unset=True).items():
        setattr(organizacion, campo, valor)
    if datos.activa is False:
        for usuario in db.scalars(select(Usuario).where(Usuario.organizacion_id == organizacion.id)):
            usuario.activo = False
    try:
        db.flush()
    except IntegrityError:
        raise HTTPException(status.HTTP_409_CONFLICT, "Ya existe una organización con ese NIT.") from None
    return organizacion


@router.get("/usuarios", response_model=list[UsuarioPublico])
def listar_usuarios(db: DB, _: Admin, rol: RolUsuario | None = None):
    consulta = select(Usuario).order_by(Usuario.creado_en.desc())
    if rol is not None:
        consulta = consulta.where(Usuario.rol == rol)
    return db.scalars(consulta).all()


@router.post("/usuarios", response_model=UsuarioPublico, status_code=status.HTTP_201_CREATED)
def crear_usuario(datos: UsuarioInternoCrear, db: DB, admin: Admin):
    """Crea cuentas de acopio, empresa aliada, transformadora, alcaldía o admin."""
    return auth_service.crear_usuario_interno(db, datos, admin)


@router.patch("/usuarios/{usuario_id}/activo", response_model=UsuarioPublico)
def cambiar_activo(usuario_id: UUID, activo: bool, db: DB, admin: Admin):
    usuario = db.get(Usuario, usuario_id)
    if usuario is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "El usuario no existe.")
    if usuario.id == admin.id:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_CONTENT, "No puedes desactivar tu propia cuenta.")
    usuario.activo = activo
    return usuario


@router.post("/usuarios/{usuario_id}/password-temporal", response_model=UsuarioPublico)
def password_temporal(usuario_id: UUID, datos: PasswordTemporal, db: DB, admin: Admin):
    """Restablece la contraseña (olvido o bloqueo). El usuario debe cambiarla al entrar."""
    usuario = db.get(Usuario, usuario_id)
    if usuario is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "El usuario no existe.")
    return auth_service.restablecer_password(db, usuario, datos.password_temporal)


# ---- Códigos QR -----------------------------------------------------------------
@router.get("/codigos", response_model=list[CodigoSalida])
def listar_codigos(db: DB, _: Admin, tipo: TipoCodigoQR | None = None):
    consulta = select(CodigoQR).order_by(CodigoQR.creado_en.desc(), CodigoQR.codigo.desc())
    if tipo is not None:
        consulta = consulta.where(CodigoQR.tipo == tipo)
    return db.scalars(consulta).all()


@router.post("/codigos", response_model=list[CodigoSalida], status_code=status.HTTP_201_CREATED)
def generar_codigos(datos: GenerarCodigos, db: DB, admin: Admin):
    """Crea códigos con números seguidos al último que existe (para imprimir la hoja)."""
    return codigos_service.generar(db, admin, datos.tipo, datos.cantidad)


@router.patch("/codigos/{codigo}", response_model=CodigoSalida)
def cambiar_estado_codigo(codigo: str, datos: CambioEstado, db: DB, _: Admin):
    """Marcar un carnet o saco como dañado, o volverlo a dejar sin asignar."""
    return codigos_service.cambiar_estado(db, codigo, datos.estado)


# ---- Precios por kg -----------------------------------------------------------
def _tabla_precios(db) -> TablaPrecios:
    precios = {(p.material, p.grado): p.precio_kg for p in db.scalars(select(PrecioMaterial))}
    materiales = sorted({m for m, _ in precios}, key=lambda m: list(type(m)).index(m))
    bono = db.get(Parametro, "bono_zona_kg")
    return TablaPrecios(
        precios=[PrecioFila(material=m, grado_a=precios[(m, Grado.A)], grado_b=precios[(m, Grado.B)])
                 for m in materiales],
        bono_zona_kg=int(bono.valor) if bono else 0,
    )


@router.get("/precios", response_model=TablaPrecios)
def ver_precios(db: DB, _: Admin):
    return _tabla_precios(db)


@router.put("/precios", response_model=TablaPrecios)
def guardar_precios(datos: TablaPrecios, db: DB, admin: Admin):
    for fila in datos.precios:
        for grado, valor in ((Grado.A, fila.grado_a), (Grado.B, fila.grado_b)):
            precio = db.get(PrecioMaterial, (fila.material, grado))
            if precio is None:
                db.add(PrecioMaterial(material=fila.material, grado=grado, precio_kg=valor,
                                      actualizado_por=admin.id))
            else:
                precio.precio_kg, precio.actualizado_por = valor, admin.id
    bono = db.get(Parametro, "bono_zona_kg")
    if bono is None:
        db.add(Parametro(clave="bono_zona_kg", valor=datos.bono_zona_kg, actualizado_por=admin.id))
    else:
        bono.valor, bono.actualizado_por = datos.bono_zona_kg, admin.id
    db.flush()
    return _tabla_precios(db)
