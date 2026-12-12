"""Crea el primer administrador (los demás roles los crea él desde la API).

Uso:
  python -m scripts.crear_admin --nombre "Laura Torres" --documento 1047000000 \
      --celular 3000000000 --correo admin@heroicaverde.com
La contraseña se pide por consola para que no quede en el historial.
"""

import argparse
import getpass

from sqlalchemy import or_, select

from app.core.database import SessionLocal
from app.core.security import hashear_password
from app.models import Usuario
from app.models.enums import RolUsuario


def main() -> None:
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("--nombre", required=True)
    p.add_argument("--documento", required=True)
    p.add_argument("--celular", required=True)
    p.add_argument("--correo", required=True)
    a = p.parse_args()

    password = getpass.getpass("Contraseña (mínimo 8 caracteres): ")
    if len(password) < 8 or password != getpass.getpass("Repítela: "):
        raise SystemExit("La contraseña es muy corta o no coincide.")

    with SessionLocal.begin() as db:
        existe = db.scalar(select(Usuario).where(or_(
            Usuario.documento == a.documento, Usuario.celular == a.celular, Usuario.correo == a.correo.lower()
        )))
        if existe:
            raise SystemExit(f"Ya existe un usuario con esos datos: {existe.correo or existe.celular}")
        db.add(Usuario(nombre=a.nombre, documento=a.documento, celular=a.celular, correo=a.correo.lower(),
                       password_hash=hashear_password(password), rol=RolUsuario.admin))
    print(f"Administrador {a.correo} creado.")


if __name__ == "__main__":
    main()
