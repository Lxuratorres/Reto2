"""Carga organizaciones y una cuenta por rol para probar el front en local.

Uso: python -m scripts.datos_demo
Todas las cuentas usan la contraseña "heroica123" (las mismas de src/data/cuentas.js del front).
NO correr en producción: el script se niega si ENTORNO=produccion.
"""

from sqlalchemy import select

from app.core.config import get_settings
from app.core.database import SessionLocal
from app.core.security import hashear_password
from app.models import Barrio, Organizacion, Usuario, Zona
from app.models.enums import CategoriaEmpresa, RolUsuario, TipoOrganizacion

PASSWORD_DEMO = "heroica123"

ORGANIZACIONES = [
    ("Acopio Bazurto", "900100001", TipoOrganizacion.acopio, None, "Mercado de Bazurto", None),
    ("Hotel Bahía Real", "900100002", TipoOrganizacion.empresa_aliada, CategoriaEmpresa.hotel,
     "Hotel Bahía Real, Bocagrande", "Bocagrande"),
    ("Comercial La Marina", "900100003", TipoOrganizacion.empresa_aliada, CategoriaEmpresa.comercio,
     "Centro, Cartagena", None),
    ("Transformadora Marea", "900100004", TipoOrganizacion.transformadora, None, "Mamonal, Cartagena", None),
    ("Plásticos del Caribe", "900100005", TipoOrganizacion.transformadora, None, "Mamonal, Cartagena", None),
    ("Alcaldía de Cartagena", "890480184", TipoOrganizacion.alcaldia, None, "Centro Histórico", None),
]

# (nombre, documento, celular, correo, rol, organización)
USUARIOS = [
    ("Administración Heroica Verde", "1000000001", "3000000001", "admin@heroicaverde.com", RolUsuario.admin, None),
    ("Vecina de prueba", "1000000002", "3000000002", "comunidad@heroicaverde.com", RolUsuario.comunidad, None),
    ("Operador de acopio", "1000000003", "3000000003", "acopio@heroicaverde.com", RolUsuario.acopio,
     "Acopio Bazurto"),
    ("Hotel Bahía Real", "900100002", "3000000004", "empresa@heroicaverde.com", RolUsuario.empresa,
     "Hotel Bahía Real"),
    ("Transformadora Marea", "900100004", "3000000005", "transformadora@heroicaverde.com",
     RolUsuario.transformadora, "Transformadora Marea"),
    ("Alcaldía de Cartagena", "890480184", "3000000006", "alcaldia@heroicaverde.com", RolUsuario.alcaldia,
     "Alcaldía de Cartagena"),
]


def main() -> None:
    if get_settings().entorno == "produccion":
        raise SystemExit("No se cargan datos de demostración en producción.")

    with SessionLocal.begin() as db:
        orgs: dict[str, Organizacion] = {}
        for nombre, nit, tipo, categoria, direccion, zona in ORGANIZACIONES:
            org = db.scalar(select(Organizacion).where(Organizacion.nit == nit))
            if org is None:
                zona_id = db.scalar(select(Zona.id).where(Zona.nombre == zona)) if zona else None
                org = Organizacion(nombre=nombre, nit=nit, tipo=tipo, categoria=categoria,
                                   direccion=direccion, zona_id=zona_id)
                db.add(org)
                db.flush()
            orgs[nombre] = org

        barrio_id = db.scalar(select(Barrio.id).where(Barrio.nombre == "Caño Juan Angola"))
        password_hash = hashear_password(PASSWORD_DEMO)
        for nombre, documento, celular, correo, rol, org in USUARIOS:
            if db.scalar(select(Usuario).where(Usuario.correo == correo)):
                continue
            db.add(Usuario(
                nombre=nombre, documento=documento, celular=celular, correo=correo,
                password_hash=password_hash, rol=rol,
                organizacion_id=orgs[org].id if org else None,
                barrio_id=barrio_id if rol == RolUsuario.comunidad else None,
            ))
    print("Datos de demostración listos. Contraseña de todas las cuentas:", PASSWORD_DEMO)
    for _, _, celular, correo, rol, _ in USUARIOS:
        print(f"  {rol.value:<15} {correo:<35} {celular}")


if __name__ == "__main__":
    main()
