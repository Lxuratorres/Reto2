"""Comprueba que los modelos de Python y el SQL describen las mismas tablas y columnas,
y que las reglas importantes viven en la base (no solo en el código)."""

import pytest
from sqlalchemy import inspect, text
from sqlalchemy.exc import IntegrityError

from app.core.database import Base, engine


def test_modelos_coinciden_con_sql():
    import app.models  # noqa: F401  (registra todos los modelos)

    inspector = inspect(engine)
    tablas_sql = set(inspector.get_table_names())
    for tabla in Base.metadata.sorted_tables:
        assert tabla.name in tablas_sql, f"Falta la tabla {tabla.name} en el SQL"
        columnas_sql = {c["name"] for c in inspector.get_columns(tabla.name)}
        columnas_py = {c.name for c in tabla.columns}
        assert columnas_py == columnas_sql, f"{tabla.name}: difieren {columnas_py ^ columnas_sql}"
    assert tablas_sql == {t.name for t in Base.metadata.sorted_tables}


def _sql(sentencias: str):
    with engine.begin() as c:
        for s in sentencias.strip().split(";\n"):
            if s.strip():
                c.execute(text(s))


@pytest.fixture
def acopio_con_reciclador():
    _sql("""
    insert into organizaciones (id, nombre, tipo) values ('00000000-0000-0000-0000-00000000000a', 'Acopio', 'acopio');
    insert into codigos_qr (id, codigo, tipo) values
      ('00000000-0000-0000-0000-0000000000c1', 'CTG-SAC-001', 'saco'),
      ('00000000-0000-0000-0000-0000000000c2', 'CTG-SAC-002', 'saco');
    insert into recicladores (id, nombre) values ('00000000-0000-0000-0000-0000000000e1', 'María López')
    """)


def test_un_reciclador_no_tiene_dos_sacos_activos(acopio_con_reciclador):
    zona = "(select id from zonas where nombre = 'Bocagrande')"
    base = ("insert into salidas_saco (saco_id, reciclador_id, acopio_id, zona_destino_id) values "
            "('{saco}', '00000000-0000-0000-0000-0000000000e1', '00000000-0000-0000-0000-00000000000a', " + zona + ")")
    _sql(base.format(saco="00000000-0000-0000-0000-0000000000c1"))
    with pytest.raises(IntegrityError):
        _sql(base.format(saco="00000000-0000-0000-0000-0000000000c2"))


def test_grado_a_solo_para_hotel_o_comercio(acopio_con_reciclador):
    base = ("insert into entregas (reciclador_id, acopio_id, origen, grado) values "
            "('00000000-0000-0000-0000-0000000000e1', '00000000-0000-0000-0000-00000000000a', '{o}', '{g}')")
    _sql(base.format(o="hotel", g="A"))
    _sql(base.format(o="hotel", g="B"))      # el operador puede bajar a B si llega sucio
    with pytest.raises(IntegrityError):
        _sql(base.format(o="playa", g="A"))


def test_vistas_de_inventario_y_saldo(acopio_con_reciclador):
    _sql("""
    insert into entregas (id, reciclador_id, acopio_id, origen, grado) values
      ('00000000-0000-0000-0000-0000000000f1', '00000000-0000-0000-0000-0000000000e1',
       '00000000-0000-0000-0000-00000000000a', 'playa', 'B');
    insert into entrega_lineas (id, entrega_id, material, kg, aceptado, motivo_rechazo, precio_kg) values
      ('00000000-0000-0000-0000-0000000000d1', '00000000-0000-0000-0000-0000000000f1', 'PET', 2, true, null, 1530),
      ('00000000-0000-0000-0000-0000000000d2', '00000000-0000-0000-0000-0000000000f1', 'PP', 1, false, 'mojado', 1530);
    insert into lotes (id, acopio_id, material, grado, kg) values
      ('00000000-0000-0000-0000-0000000000b1', '00000000-0000-0000-0000-00000000000a', 'PET', 'B', 0.5);
    insert into lote_lineas (lote_id, entrega_linea_id, kg) values
      ('00000000-0000-0000-0000-0000000000b1', '00000000-0000-0000-0000-0000000000d1', 0.5)
    """)
    with engine.connect() as c:
        subtotales = c.execute(text("select material, subtotal from entrega_lineas order by material")).all()
        inventario = c.execute(text("select material, grado, kg_disponibles from v_inventario_disponible")).all()
        saldo = c.execute(text("select kg_saldo from v_saldo_reciclador")).scalar()
        destino = c.execute(text("select destino_recomendado from lotes")).scalar()
    assert [tuple(s) for s in subtotales] == [("PET", 3060), ("PP", 0)]   # lo rechazado no se paga
    assert [(m, g, float(k)) for m, g, k in inventario] == [("PET", "B", 1.5)]
    assert float(saldo) == 2
    assert destino == "Madera plástica o construcción"
