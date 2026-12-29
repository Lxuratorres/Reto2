"""Centro de acopio: recicladores, grupos, sacos, recepción de material, lotes y cartelera."""

from datetime import date
from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, File, Form, HTTPException, UploadFile, status
from pydantic import TypeAdapter, ValidationError

from app.core.deps import DB, Acopio, CentroInscrito
from app.models.enums import Grado, OrigenMaterial
from app.schemas.centros import AceptarReciclador, CodigosDelCentro, DatosReciclador, DestinoCrear, EstadoCodigoCentro, PreciosCentro, RastreoCrear, TagVincular, ZonaDelCentro
from app.schemas.operacion import CambioGrupo, GrupoCrear, LineaPeso, LoteCrear, SacoEntregar
from app.services import (
    acopio_service, centros_service, documentos, impacto_service, lotes_service, recicladores_service, sacos_service,
)
from app.services.storage import guardar_foto

router = APIRouter(prefix="/acopio", tags=["Acopio"])
_lineas = TypeAdapter(list[LineaPeso])


@router.get("/panel")
def panel(db: DB, usuario: Acopio) -> dict:
    """Todo lo que muestran las pantallas del acopio: personas, grupos, sacos, cifras del día, inventario y lotes."""
    return acopio_service.panel(db, usuario)


@router.get("/cartelera")
def cartelera(db: DB, _: Acopio) -> dict:
    """A dónde conviene ir hoy: zonas por nivel, bono y material limpio para recoger."""
    return acopio_service.cartelera(db)


# ---- Recicladores y grupos ------------------------------------------------------
@router.post("/recicladores", status_code=status.HTTP_201_CREATED)
async def registrar_reciclador(
    db: DB,
    usuario: Acopio,
    nombre: Annotated[str, Form(min_length=2, max_length=60)],
    carnet: Annotated[str, Form(description="Código del carnet nuevo, p. ej. ID-REC-201")],
    documento: Annotated[str | None, Form()] = None,
    telefono: Annotated[str | None, Form(description="Celular de un familiar")] = None,
    foto: Annotated[UploadFile | None, File(description="Foto del rostro")] = None,
) -> dict:
    ruta = await guardar_foto(foto, "recicladores") if foto is not None and foto.filename else None
    reciclador = acopio_service.registrar_reciclador(
        db, usuario, nombre=nombre, carnet=carnet, documento=documento, telefono=telefono, foto_ruta=ruta
    )
    return {"id": reciclador.id, "nombre": reciclador.nombre, "carnet": carnet.strip().upper()}


@router.put("/recicladores/{carnet}/grupo")
def cambiar_grupo(carnet: str, datos: CambioGrupo, db: DB, usuario: Acopio) -> dict:
    reciclador = acopio_service.cambiar_grupo(db, usuario, carnet, datos.grupo_id)
    return {"carnet": carnet.upper(), "grupo_id": reciclador.grupo_id}


@router.post("/recicladores/{carnet}/beneficios/{beneficio_id}", status_code=status.HTTP_201_CREATED)
def entregar_beneficio(carnet: str, beneficio_id: UUID, db: DB, usuario: Acopio) -> dict:
    """Entrega un beneficio que la persona ya se ganó con sus kilos."""
    return acopio_service.entregar_beneficio(db, usuario, carnet, beneficio_id)


@router.post("/grupos", status_code=status.HTTP_201_CREATED)
def crear_grupo(datos: GrupoCrear, db: DB, usuario: Acopio) -> dict:
    grupo = acopio_service.crear_grupo(db, usuario, datos)
    return {"id": grupo.id, "nombre": grupo.nombre}


@router.post("/grupos/{grupo_id}/retos/{reto_id}", status_code=status.HTTP_201_CREATED)
def inscribir_en_reto(grupo_id: UUID, reto_id: UUID, db: DB, usuario: Acopio) -> dict:
    inscripcion = acopio_service.inscribir_en_reto(db, usuario, grupo_id, reto_id)
    return {"grupo_id": grupo_id, "reto_id": reto_id, "inscrito_en": inscripcion.inscrito_en}


# ---- Sacos y material -----------------------------------------------------------
@router.post("/sacos/entregar", status_code=status.HTTP_201_CREATED)
def entregar_saco(datos: SacoEntregar, db: DB, usuario: Acopio) -> dict:
    """La persona sale a recolectar con un saco y un destino."""
    salida = acopio_service.entregar_saco(db, usuario, carnet=datos.carnet, saco=datos.saco,
                                          zona_id=datos.zona_id, publicacion_id=datos.publicacion_id)
    return {"id": salida.id, "saco": datos.saco.upper(), "carnet": datos.carnet.upper()}


@router.post("/entregas", status_code=status.HTTP_201_CREATED)
async def recibir_material(
    db: DB,
    usuario: Acopio,
    saco: Annotated[str, Form(description="Código del saco que llegó")],
    origen: Annotated[OrigenMaterial, Form()],
    grado: Annotated[Grado, Form()],
    lineas: Annotated[str, Form(description='JSON: [{"material":"PET","kg":4.5,"aceptado":true}]')],
    beneficios: Annotated[list[UUID] | None, Form(description="Beneficios que se entregan ahora")] = None,
    foto: Annotated[UploadFile | None, File(description="Foto de la báscula")] = None,
    zona_id: Annotated[UUID | None, Form(description="Dónde se recolectó, si no fue en el destino")] = None,
) -> dict:
    """Recibe el saco: pesa, paga (precio por kg + bono de zona) y suma a beneficios, retos e inventario.

    Se envía como multipart/form-data porque puede llevar la foto de la báscula.
    """
    try:
        pesos = _lineas.validate_json(lineas)
    except ValidationError:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_CONTENT, "Revisa los kilos de cada plástico.") from None
    ruta = await guardar_foto(foto, "basculas") if foto is not None and foto.filename else None
    return acopio_service.recibir_material(db, usuario, saco=saco, origen=origen, grado=grado, lineas=pesos,
                                           beneficios=beneficios or [], foto_ruta=ruta, zona_id=zona_id)


# ---- Lotes y pedidos --------------------------------------------------------------
@router.post("/lotes", status_code=status.HTTP_201_CREATED)
def crear_lote(datos: LoteCrear, db: DB, usuario: Acopio) -> dict:
    lote = lotes_service.crear_lote(db, usuario, material=datos.material, grado=datos.grado,
                                    pedido_id=datos.pedido_id, kg=datos.kg, nombre=datos.nombre,
                                    presentacion=datos.presentacion, descripcion=datos.descripcion,
                                    precio_kg=datos.precio_kg)
    return {"id": lote.id, "codigo": lote.codigo, "kg": float(lote.kg), "estado": lote.estado.value}


@router.post("/pedidos/{pedido_id}/preparar")
def preparar_pedido(pedido_id: UUID, db: DB, usuario: Acopio) -> dict:
    pedido = lotes_service.preparar_pedido(db, usuario, pedido_id)
    return {"id": pedido.id, "codigo": pedido.codigo, "estado": pedido.estado.value}


@router.post("/lotes/{lote_id}/despachar")
def despachar_lote(lote_id: UUID, db: DB, usuario: Acopio) -> dict:
    """El lote reservado sale hacia la planta de la transformadora."""
    lote = lotes_service.despachar_lote(db, usuario, lote_id)
    return {"id": lote.id, "codigo": lote.codigo, "estado": lote.estado.value}


@router.post("/lotes/{lote_id}/foto")
async def foto_lote(lote_id: UUID, db: DB, usuario: Acopio, foto: Annotated[UploadFile, File()]) -> dict:
    lote = lotes_service._lote_propio(db, usuario, lote_id)
    lote.foto_ruta = await guardar_foto(foto, "productos")
    return {"id": lote.id}


@router.post("/lotes/{lote_id}/certificado", status_code=status.HTTP_201_CREATED)
def subir_certificado(
    lote_id: UUID,
    db: DB,
    usuario: Acopio,
    numero: Annotated[str, Form(min_length=2, max_length=40)],
    emisor: Annotated[str, Form(min_length=3, max_length=120, description="Quién firma el certificado")],
    fecha: Annotated[date, Form()],
    archivo: Annotated[UploadFile, File(description="PDF, JPG o PNG")],
) -> dict:
    """Certificado del lote. Al subirlo, el lote queda publicado para las empresas."""
    lote = lotes_service.subir_certificado(db, usuario, lote_id, numero=numero.strip(), emisor=emisor.strip(),
                                           fecha=fecha, archivo=documentos.leer(archivo))
    return {"id": lote.id, "codigo": lote.codigo, "estado": lote.estado.value}


@router.delete("/lotes/{lote_id}", status_code=status.HTTP_204_NO_CONTENT)
def deshacer_lote(lote_id: UUID, db: DB, usuario: Acopio) -> None:
    lotes_service.deshacer_lote(db, usuario, lote_id)


# ---- Mi centro: validación y documentos ----------------------------------------------
@router.get("/centro")
def mi_centro(db: DB, usuario: CentroInscrito) -> dict:
    """Datos, estado de la validación y documentos. Se puede ver aunque el centro no esté aprobado."""
    return centros_service.ficha(db, usuario.organizacion)


@router.post("/centro/documentos", status_code=status.HTTP_201_CREATED)
def subir_documento(db: DB, usuario: CentroInscrito, tipo: Annotated[str, Form()],
                    archivo: Annotated[UploadFile, File(description="PDF, JPG o PNG")]) -> dict:
    return centros_service.subir_documento(db, usuario, tipo, documentos.leer(archivo))


@router.post("/centro/revision")
def pedir_revision(db: DB, usuario: CentroInscrito) -> dict:
    """Después de corregir lo que pidió el administrador."""
    return centros_service.pedir_revision(db, usuario)


@router.get("/transparencia")
def transparencia(db: DB, usuario: Acopio) -> dict:
    """Cuánto se ha pagado, cuánto se ha reciclado y la huella de carbono evitada."""
    return {**impacto_service.resumen(db, acopio_id=usuario.organizacion_id),
            "personas": impacto_service.por_reciclador(db, usuario.organizacion_id)}


# ---- Inventario de QR y rastro de sacos --------------------------------------------------
@router.get("/codigos")
def inventario_codigos(db: DB, usuario: Acopio) -> list[dict]:
    return sacos_service.inventario(db, usuario)


@router.post("/codigos", status_code=status.HTTP_201_CREATED)
def generar_codigos(datos: CodigosDelCentro, db: DB, usuario: Acopio) -> list[str]:
    return sacos_service.generar(db, usuario, datos.tipo, datos.cantidad)


@router.patch("/codigos/{codigo}")
def estado_codigo(codigo: str, datos: EstadoCodigoCentro, db: DB, usuario: Acopio) -> dict:
    return sacos_service.cambiar_estado(db, usuario, codigo, datos.estado)


@router.put("/codigos/{codigo}/tag")
def vincular_tag(codigo: str, datos: TagVincular, db: DB, usuario: Acopio) -> dict:
    """Une (o quita) el tag NFC/RFID de un carnet o un saco."""
    return sacos_service.vincular_tag(db, usuario, codigo, datos.tag)


@router.post("/destinos", status_code=status.HTTP_201_CREATED)
def crear_destino(datos: DestinoCrear, db: DB, usuario: Acopio) -> dict:
    """Agrega un lugar a la lista de destinos."""
    return sacos_service.crear_destino(db, usuario, datos)


@router.put("/precios")
def guardar_precios(datos: PreciosCentro, db: DB, usuario: Acopio) -> dict:
    """Precio por kilo que paga este centro. No cambia los de otros centros ni los pagos ya hechos."""
    return acopio_service.guardar_precios(db, usuario, datos)


@router.patch("/zonas/{zona_id}")
def actualizar_zona(zona_id: UUID, datos: ZonaDelCentro, db: DB, usuario: Acopio) -> dict:
    """Cambia el nivel de una zona y el bono que paga este centro."""
    return acopio_service.actualizar_zona(db, usuario, zona_id, datos)


@router.get("/sacos/{codigo}")
def ficha_saco(codigo: str, db: DB, usuario: Acopio) -> dict:
    """De quién es el saco, a dónde va, por dónde ha pasado y qué trajo en cada viaje."""
    return sacos_service.ficha(db, usuario, codigo)


@router.post("/sacos/{codigo}/rastreo", status_code=status.HTTP_201_CREATED)
def rastrear_saco(codigo: str, datos: RastreoCrear, db: DB, usuario: Acopio) -> dict:
    return sacos_service.rastrear_por_codigo(db, usuario, codigo, datos)


# ---- Solicitudes de recicladores -----------------------------------------------------------
@router.get("/solicitudes")
def solicitudes(db: DB, usuario: Acopio) -> list[dict]:
    return recicladores_service.solicitudes(db, usuario.organizacion_id)


@router.post("/solicitudes/{reciclador_id}/aceptar")
def aceptar_solicitud(reciclador_id: UUID, datos: AceptarReciclador, db: DB, usuario: Acopio) -> dict:
    return recicladores_service.aceptar(db, usuario, reciclador_id, datos.carnet)


@router.post("/solicitudes/{reciclador_id}/rechazar", status_code=status.HTTP_204_NO_CONTENT)
def rechazar_solicitud(reciclador_id: UUID, db: DB, usuario: Acopio) -> None:
    recicladores_service.rechazar(db, usuario, reciclador_id)


@router.patch("/recicladores/{carnet}")
def completar_reciclador(carnet: str, datos: DatosReciclador, db: DB, usuario: Acopio) -> dict:
    """Agrega la cédula que faltaba. Con ella la persona puede crear su cuenta."""
    return recicladores_service.agregar_documento(db, usuario, carnet, datos.documento)
