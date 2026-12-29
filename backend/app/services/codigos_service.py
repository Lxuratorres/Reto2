"""Códigos QR de carnets (ID-REC-###) y sacos (CTG-SAC-###) que imprime el admin."""

import re
from uuid import UUID

from fastapi import HTTPException, status
from sqlalchemy import select, text
from sqlalchemy.orm import Session

from app.models import CodigoQR, Usuario
from app.models.enums import EstadoCodigoQR, TipoCodigoQR

PREFIJO = {TipoCodigoQR.carnet: "ID-REC", TipoCodigoQR.saco: "CTG-SAC"}
MAX_POR_LOTE = 500


def numero(codigo: str) -> int:
    return int(re.search(r"(\d+)$", codigo).group(1))


def generar(db: Session, admin: Usuario, tipo: TipoCodigoQR, cantidad: int,
            acopio_id: UUID | None = None) -> list[CodigoQR]:
    if not 1 <= cantidad <= MAX_POR_LOTE:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_CONTENT, f"Genera entre 1 y {MAX_POR_LOTE} códigos.")
    # Bloqueo para que dos admins generando a la vez no repitan números
    db.execute(text("select pg_advisory_xact_lock(hashtext('codigos_qr'))"))
    existentes = db.scalars(select(CodigoQR.codigo).where(CodigoQR.tipo == tipo)).all()
    siguiente = max((numero(c) for c in existentes), default=0) + 1
    nuevos = [
        CodigoQR(codigo=f"{PREFIJO[tipo]}-{n:03d}", tipo=tipo, creado_por=admin.id, acopio_id=acopio_id)
        for n in range(siguiente, siguiente + cantidad)
    ]
    db.add_all(nuevos)
    db.flush()
    return nuevos


def cambiar_estado(db: Session, codigo: str, estado: EstadoCodigoQR) -> CodigoQR:
    qr = db.scalar(select(CodigoQR).where(CodigoQR.codigo == codigo.upper()))
    if qr is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Ese código no existe.")
    qr.estado = estado
    db.flush()
    return qr
