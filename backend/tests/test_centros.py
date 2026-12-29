"""Centro de aprovechamiento y recicladores con cuenta: de la inscripción a la venta con certificado."""

import json

from app.services.comun import digito_nit, hoy
from tests.conftest import _crear_usuario, _token

API = "/api/v1"
PDF = b"%PDF-1.4 prueba"


def _pdf(nombre="doc.pdf", contenido=PDF):
    return (nombre, contenido, "application/pdf")


def _inscribir(cliente, archivos=None, **cambios):
    datos = {"nombre": "Centro Manga", "nit": f"901234567-{digito_nit('901234567')}", "direccion": "Calle 25 # 10-20, Manga",
             "horario": "Lunes a sábado, 7 a 5", "materiales": "PET, HDPE", "representante": "Rosa Pérez",
             "documento": "45000111", "celular": "3105556677", "correo": "centro@manga.co",
             "password": "clave-segura-1", "acepta_terminos": "true", **cambios}
    archivos = archivos or {k: _pdf() for k in ("rut", "camara_comercio", "cedula_representante")}
    return cliente.post(f"{API}/centros/inscripcion", data=datos, files=archivos)


def _h(respuesta):
    return {"Authorization": f"Bearer {respuesta.json()['access_token']}"}


def _aprobado(cliente, admin_headers):
    h = _h(_inscribir(cliente))
    centro = cliente.get(f"{API}/acopio/centro", headers=h).json()
    r = cliente.post(f"{API}/admin/centros/{centro['id']}/decision", headers=admin_headers, json={"aprobar": True})
    assert r.status_code == 200, r.text
    return h, centro


def _persona(cliente, **cambios):
    return cliente.post(f"{API}/auth/registro-reciclador", json={
        "nombre": "Juan Reciclador", "documento": "73000222", "celular": "3201112233", "barrio": "Otro",
        "password": "clave-segura-1", "acepta_terminos": True, **cambios})


def test_digito_nit():
    assert digito_nit("890480184") == 4      # Alcaldía de Cartagena
    assert digito_nit("800250984") == 6      # Superintendencia de Servicios Públicos


def test_inscripcion_y_validacion(cliente, admin_headers):
    assert _inscribir(cliente, nit="9012345670" if digito_nit("901234567") else "9012345671").status_code == 422
    malo = {"rut": ("rut.pdf", b"<html>", "application/pdf"), "camara_comercio": _pdf(), "cedula_representante": _pdf()}
    assert _inscribir(cliente, malo).status_code == 422
    assert cliente.get(f"{API}/admin/centros", headers=admin_headers).json() == []     # nada quedó a medias

    r = _inscribir(cliente)
    assert r.status_code == 201, r.text
    h = _h(r)
    assert _inscribir(cliente, documento="45000112", celular="3105556678", correo="b@b.co").status_code == 409   # NIT
    centro = cliente.get(f"{API}/acopio/centro", headers=h).json()
    assert centro["estado"] == "pendiente" and len(centro["documentos"]) == 3 and centro["codigo"].startswith("CAP-")

    # Pendiente: no opera, no aparece en la lista y su ficha pública no lo respalda
    for ruta in ("panel", "codigos", "transparencia", "solicitudes"):
        assert cliente.get(f"{API}/acopio/{ruta}", headers=h).status_code == 403
    assert cliente.get(f"{API}/centros").json() == []
    assert cliente.get(f"{API}/centros/{centro['codigo']}").json()["vigente"] is False

    # Documentos: el centro y el admin sí; otro centro, no
    doc = centro["documentos"][0]["id"]
    assert cliente.get(f"{API}/centros/documentos/{doc}", headers=admin_headers).content == PDF
    assert cliente.get(f"{API}/centros/documentos/{doc}", headers=h).status_code == 200
    _crear_usuario("acopio", "otro@prueba.co", "3004445566", "22222222", "acopio")
    otro = _token(cliente, "otro@prueba.co")
    assert cliente.get(f"{API}/centros/documentos/{doc}", headers=otro).status_code == 404
    assert cliente.get(f"{API}/centros/documentos/{doc}").status_code == 401

    # Rechazo con motivo, corrección y aprobación
    url = f"{API}/admin/centros/{centro['id']}/decision"
    assert cliente.post(url, headers=h, json={"aprobar": True}).status_code == 403
    assert cliente.post(url, headers=admin_headers, json={"aprobar": False}).status_code == 422
    assert cliente.post(url, headers=admin_headers, json={"aprobar": False, "motivo": "El RUT no se lee"}).status_code == 200
    assert cliente.get(f"{API}/acopio/centro", headers=h).json()["motivo"] == "El RUT no se lee"
    assert cliente.post(f"{API}/acopio/centro/documentos", headers=h, data={"tipo": "rut"},
                        files={"archivo": _pdf("rut2.pdf")}).status_code == 201
    assert cliente.post(f"{API}/acopio/centro/revision", headers=h).json()["estado"] == "pendiente"
    assert cliente.post(url, headers=admin_headers, json={"aprobar": True}).json()["estado"] == "aprobado"
    assert cliente.get(f"{API}/acopio/panel", headers=h).status_code == 200
    publica = cliente.get(f"{API}/centros/{centro['codigo'].lower()}").json()
    assert publica["vigente"] and "RUT" in publica["documentos"] and "45000111" not in json.dumps(publica)


def test_flujo_completo(cliente, admin_headers):
    h, centro = _aprobado(cliente, admin_headers)

    # El centro genera sus propios códigos; otro centro no los ve
    assert cliente.post(f"{API}/acopio/codigos", headers=h, json={"tipo": "carnet", "cantidad": 2}).status_code == 201
    saco = cliente.post(f"{API}/acopio/codigos", headers=h, json={"tipo": "saco", "cantidad": 1}).json()[0]
    _crear_usuario("acopio", "otro@prueba.co", "3004445566", "22222222", "acopio")
    otro = _token(cliente, "otro@prueba.co")
    assert cliente.get(f"{API}/acopio/codigos", headers=otro).json() == []
    assert cliente.get(f"{API}/acopio/sacos/{saco}", headers=otro).status_code == 404

    # La persona se registra sola, pide entrar y el centro la acepta con un carnet
    r = _persona(cliente, acopio_id=centro["id"])
    assert r.status_code == 201 and r.json()["pagina_inicio"] == "reciclador/resumen", r.text
    yo = _h(r)
    assert cliente.get(f"{API}/acopio/panel", headers=yo).status_code == 403
    pedido = cliente.get(f"{API}/acopio/solicitudes", headers=h).json()
    assert len(pedido) == 1 and pedido[0]["carnet"] is None
    url = f"{API}/acopio/solicitudes/{pedido[0]['id']}/aceptar"
    assert cliente.post(url, headers=otro, json={"carnet": "ID-REC-001"}).status_code == 404
    assert cliente.post(url, headers=h, json={}).status_code == 409
    assert cliente.post(url, headers=h, json={"carnet": "ID-REC-001"}).status_code == 200
    mio = cliente.get(f"{API}/reciclador/panel", headers=yo).json()
    assert mio["centro"]["nombre"] == "Centro Manga" and mio["carnet"] == "ID-REC-001" and mio["resumen"]["pagado"] == 0

    # Sale con el saco, marca por dónde va y vuelve. El operador corrige la zona donde de verdad recolectó
    zonas = {z["nombre"]: z for z in cliente.get(f"{API}/acopio/panel", headers=h).json()["zonas"]}
    assert cliente.post(f"{API}/reciclador/saco/rastreo", headers=yo, json={"estado": "lleno"}).status_code == 409
    assert cliente.post(f"{API}/acopio/sacos/entregar", headers=h, json={
        "carnet": "ID-REC-001", "saco": saco, "zona_id": zonas["Bocagrande"]["id"]}).status_code == 201
    r = cliente.post(f"{API}/reciclador/saco/rastreo", headers=yo,
                     json={"estado": "recolectando", "latitud": 10.442, "longitud": -75.535})
    assert r.status_code == 201 and r.json()["rastreos"][0]["zona"] == "Playa de Marbella", r.text
    fila = next(c for c in cliente.get(f"{API}/acopio/codigos", headers=h).json() if c["codigo"] == saco)
    assert fila["persona"] == "Juan Reciclador" and fila["destino"] == "Bocagrande" and fila["ultimo_punto"]
    assert cliente.patch(f"{API}/acopio/codigos/{saco}", headers=h, json={"estado": "danado"}).status_code == 409
    assert cliente.post(f"{API}/reciclador/solicitud", headers=yo, json={"acopio_id": str(
        cliente.get(f"{API}/acopio/centro", headers=otro).json()["id"])}).status_code == 409        # saco afuera
    r = cliente.post(f"{API}/acopio/entregas", headers=h, data={
        "saco": saco, "origen": "playa", "grado": "B", "zona_id": zonas["Playa de Marbella"]["id"],
        "lineas": json.dumps([{"material": "PET", "kg": 10}, {"material": "Flexible", "kg": 2},
                              {"material": "Mixto", "kg": 1, "aceptado": False}])})
    assert r.status_code == 201, r.text
    total = 10 * 1530 + 2 * 1105 + 12 * 200                 # bono: Marbella es nivel 4; Bocagrande no pagaba
    assert r.json()["total_pagado"] == total
    viaje = cliente.get(f"{API}/acopio/sacos/{saco}", headers=h).json()["viajes"][0]
    assert viaje["destino"] == "Bocagrande" and viaje["recibido"]["lugar"] == "Playa de Marbella"
    assert viaje["recibido"]["kg"] == 12 and viaje["recibido"]["kg_rechazados"] == 1

    # Las tres vistas dicen lo mismo: persona, centro y ficha pública
    t = cliente.get(f"{API}/acopio/transparencia", headers=h).json()
    p = cliente.get(f"{API}/reciclador/panel", headers=yo).json()
    publica = cliente.get(f"{API}/centros/{centro['codigo']}").json()
    for r in (t, p["resumen"], publica["impacto"]):
        assert r["pagado"] == total and r["kg"] == 12 and r["toneladas"] == 0.012 and r["co2_kg"] == 11.5
        assert r["por_mes"][-1]["pagado"] == total
    assert t["personas"][0]["pagado"] == total and p["entregas"][0]["total"] == total
    assert "Juan" not in json.dumps(publica)

    # Producto: parte del inventario; sin certificado las empresas no lo ven
    _crear_usuario("transformadora", "planta@prueba.co", "3004445588", "44444444", "transformadora")
    planta = _token(cliente, "planta@prueba.co")
    lote = {"material": "PET", "grado": "B", "kg": 8, "nombre": "PET en hojuela", "presentacion": "molido", "precio_kg": 2500}
    assert cliente.post(f"{API}/acopio/lotes", headers=h, json={**lote, "kg": 11}).status_code == 409
    r = cliente.post(f"{API}/acopio/lotes", headers=h, json=lote)
    assert r.status_code == 201 and r.json()["estado"] == "verificado", r.text
    lote_id, codigo = r.json()["id"], r.json()["codigo"]
    assert cliente.get(f"{API}/transformadora/panel", headers=planta).json()["lotes"] == []
    assert cliente.post(f"{API}/transformadora/lotes/{lote_id}/reservar", headers=planta).status_code == 409
    assert cliente.delete(f"{API}/acopio/lotes/{lote_id}", headers=otro).status_code == 404
    assert cliente.delete(f"{API}/acopio/lotes/{lote_id}", headers=h).status_code == 204
    r = cliente.post(f"{API}/acopio/lotes", headers=h, json=lote)                    # los kilos volvieron
    lote_id, codigo = r.json()["id"], r.json()["codigo"]
    datos = {"numero": "CERT-001", "emisor": "Centro Manga", "fecha": str(hoy())}
    assert cliente.post(f"{API}/acopio/lotes/{lote_id}/certificado", headers=otro, data=datos,
                        files={"archivo": _pdf()}).status_code == 404
    r = cliente.post(f"{API}/acopio/lotes/{lote_id}/certificado", headers=h, data=datos, files={"archivo": _pdf("c.pdf")})
    assert r.status_code == 201 and r.json()["estado"] == "publicado", r.text
    a_la_venta = cliente.get(f"{API}/transformadora/panel", headers=planta).json()["lotes"][0]
    assert a_la_venta["certificado"]["numero"] == "CERT-001" and a_la_venta["precio_kg"] == 2500

    # La empresa compra y verifica
    assert cliente.get(f"{API}/lotes/{codigo}/certificado", headers=planta).content == PDF
    for sin_permiso in (yo, otro):
        assert cliente.get(f"{API}/lotes/{codigo}/certificado", headers=sin_permiso).status_code == 404
    assert cliente.post(f"{API}/transformadora/lotes/{lote_id}/reservar", headers=planta).status_code == 201
    assert cliente.post(f"{API}/acopio/lotes/{lote_id}/certificado", headers=h, data=datos,
                        files={"archivo": _pdf()}).status_code == 409                 # ya no se cambia
    assert cliente.post(f"{API}/acopio/lotes/{lote_id}/despachar", headers=h).status_code == 200
    ficha = cliente.get(f"{API}/lotes/{codigo}").json()
    assert ficha["centro"]["vigente"] and ficha["certificado"]["numero"] == "CERT-001"
    assert len(ficha["certificado"]["huella"]) == 64 and ficha["pagado_recicladores"] == 8 * 1530
    assert cliente.post(f"{API}/carey", headers=yo, json={}).status_code == 200


def test_cuenta_con_historial_previo(cliente, admin_headers):
    """El centro la registró primero: la cuenta se une con cédula + carnet, nunca solo con la cédula."""
    h, _ = _aprobado(cliente, admin_headers)
    cliente.post(f"{API}/acopio/codigos", headers=h, json={"tipo": "carnet", "cantidad": 3})
    cliente.post(f"{API}/acopio/recicladores", headers=h,
                 data={"nombre": "Juan", "carnet": "ID-REC-001", "documento": "73000222"})
    assert _persona(cliente).status_code == 409
    assert _persona(cliente, carnet="ID-REC-002").status_code == 409
    r = _persona(cliente, carnet="id-rec-001")
    assert r.status_code == 201, r.text
    assert cliente.get(f"{API}/reciclador/panel", headers=_h(r)).json()["centro"]["nombre"] == "Centro Manga"

    # Registrada sin cédula y con cuenta aparte: al agregar la cédula quedan en una sola ficha
    cliente.post(f"{API}/acopio/recicladores", headers=h, data={"nombre": "Ana", "carnet": "ID-REC-002"})
    ana = _h(_persona(cliente, documento="73000333", celular="3201112244"))
    assert cliente.get(f"{API}/reciclador/panel", headers=ana).json()["centro"] is None
    r = cliente.patch(f"{API}/acopio/recicladores/ID-REC-002", headers=h, json={"documento": "73000333"})
    assert r.status_code == 200, r.text
    assert cliente.get(f"{API}/reciclador/panel", headers=ana).json()["carnet"] == "ID-REC-002"

    # Se registró sola y llega al centro en persona: entra con la misma ficha
    luis = _h(_persona(cliente, documento="73000444", celular="3201112255"))
    r = cliente.post(f"{API}/acopio/recicladores", headers=h,
                     data={"nombre": "Luis", "carnet": "ID-REC-003", "documento": "73000444"})
    assert r.status_code == 201, r.text
    assert cliente.get(f"{API}/reciclador/panel", headers=luis).json()["carnet"] == "ID-REC-003"


def test_tags_y_destinos(cliente, admin_headers):
    h, _ = _aprobado(cliente, admin_headers)
    cliente.post(f"{API}/acopio/codigos", headers=h, json={"tipo": "carnet", "cantidad": 2})
    url = f"{API}/acopio/codigos/ID-REC-00{{}}/tag"
    assert cliente.put(url.format(1), headers=h, json={"tag": "04:a1:b2:c3"}).json()["tag"] == "04A1B2C3"
    assert cliente.put(url.format(2), headers=h, json={"tag": "04-A1-B2-C3"}).status_code == 409   # un tag, una cosa
    assert cliente.put(url.format(2), headers=h, json={"tag": "ID-REC-002"}).status_code == 422
    _crear_usuario("acopio", "otro@prueba.co", "3004445566", "22222222", "acopio")
    otro = _token(cliente, "otro@prueba.co")
    assert cliente.put(url.format(1), headers=otro, json={"tag": None}).status_code == 404
    tags = {c["codigo"]: c["tag"] for c in cliente.get(f"{API}/acopio/codigos", headers=h).json()}
    assert tags == {"ID-REC-001": "04A1B2C3", "ID-REC-002": None}
    assert cliente.put(url.format(1), headers=h, json={"tag": None}).json()["tag"] is None

    r = cliente.post(f"{API}/acopio/destinos", headers=h, json={"nombre": "Playa de Crespo", "tipo": "playa"})
    assert r.status_code == 201, r.text
    assert cliente.post(f"{API}/acopio/destinos", headers=h,
                        json={"nombre": "playa de crespo", "tipo": "playa"}).status_code == 409
    zona = next(z for z in cliente.get(f"{API}/acopio/panel", headers=h).json()["zonas"] if z["nombre"] == "Playa de Crespo")
    assert zona["nivel"] is None and zona["origen"] == "playa"

    # El saco va al destino nuevo y lo que trae aparece como entrada del material sin vender
    saco = cliente.post(f"{API}/acopio/codigos", headers=h, json={"tipo": "saco", "cantidad": 1}).json()[0]
    cliente.post(f"{API}/acopio/recicladores", headers=h, data={"nombre": "Ana", "carnet": "ID-REC-001"})
    assert cliente.post(f"{API}/acopio/sacos/entregar", headers=h, json={
        "carnet": "ID-REC-001", "saco": saco, "zona_id": zona["id"]}).status_code == 201
    r = cliente.post(f"{API}/acopio/entregas", headers=h, data={
        "saco": saco, "origen": "playa", "grado": "B", "lineas": json.dumps([{"material": "PET", "kg": 7}])})
    assert r.status_code == 201 and r.json()["bono_zona"] == 0, r.text
    p = cliente.get(f"{API}/acopio/panel", headers=h).json()
    assert p["inventario"] == [{"material": "PET", "grado": "B", "kg": 7}]
    assert (p["entradas"][0]["reciclador"], p["entradas"][0]["saco"], p["entradas"][0]["kg"]) == ("Ana", saco, 7)
    cliente.post(f"{API}/acopio/lotes", headers=h, json={"material": "PET", "grado": "B", "kg": 5})
    assert cliente.get(f"{API}/acopio/panel", headers=h).json()["entradas"][0]["kg"] == 2


def _viaje(cliente, h, saco, zona_id, kg, carnet="ID-REC-001"):
    assert cliente.post(f"{API}/acopio/sacos/entregar", headers=h, json={
        "carnet": carnet, "saco": saco, "zona_id": zona_id}).status_code == 201
    r = cliente.post(f"{API}/acopio/entregas", headers=h, data={
        "saco": saco, "origen": "playa", "grado": "B", "lineas": json.dumps([{"material": "PET", "kg": kg}])})
    assert r.status_code == 201, r.text
    return r.json()


def test_precios_niveles_y_beneficio_por_saco(cliente, admin_headers):
    h, _ = _aprobado(cliente, admin_headers)
    _crear_usuario("acopio", "otro@prueba.co", "3004445566", "22222222", "acopio")
    otro = _token(cliente, "otro@prueba.co")
    cliente.post(f"{API}/acopio/codigos", headers=h, json={"tipo": "carnet", "cantidad": 1})
    saco = cliente.post(f"{API}/acopio/codigos", headers=h, json={"tipo": "saco", "cantidad": 1}).json()[0]
    cliente.post(f"{API}/acopio/recicladores", headers=h, data={"nombre": "Ana", "carnet": "ID-REC-001"})
    zonas = {z["nombre"]: z for z in cliente.get(f"{API}/acopio/panel", headers=h).json()["zonas"]}
    cano = zonas["Caño Juan Angola"]
    assert cano["nivel"] == 5 and cano["bono"] == 200 and zonas["Bocagrande"]["bono"] == 0

    # Precio propio: solo cambia en este centro
    assert cliente.put(f"{API}/acopio/precios", headers=h, json={
        "precios": [{"material": "PET", "grado": "B", "precio_kg": 0}]}).status_code == 422
    assert cliente.put(f"{API}/acopio/precios", headers=h, json={
        "precios": [{"material": "PET", "grado": "B", "precio_kg": 1600}]}).json()["PET"] == {"a": 1530, "b": 1600}
    assert cliente.get(f"{API}/acopio/panel", headers=otro).json()["precios"]["PET"]["b"] == 1530

    # Baja el nivel: deja de pagar el bono general. Con bono propio paga lo que diga el centro
    url = f"{API}/acopio/zonas/{cano['id']}"
    assert cliente.patch(url, headers=h, json={"nivel": 6}).status_code == 422
    assert cliente.patch(url, headers=h, json={"nivel": 2}).json()["bono"] == 0
    assert _viaje(cliente, h, saco, cano["id"], 10)["total_pagado"] == 16000
    assert cliente.patch(url, headers=h, json={"bono": 350}).json() == {
        "id": cano["id"], "nombre": "Caño Juan Angola", "nivel": 2, "bono": 350}
    assert _viaje(cliente, h, saco, cano["id"], 10)["total_pagado"] == 19500
    en_otro = {z["nombre"]: z for z in cliente.get(f"{API}/acopio/panel", headers=otro).json()["zonas"]}
    assert en_otro["Caño Juan Angola"]["nivel"] == 2 and en_otro["Caño Juan Angola"]["bono"] == 0
    assert cliente.patch(url, headers=h, json={"bono": None}).json()["bono"] == 0

    # Un saco muy pesado no da dos veces el mismo beneficio
    _crear_usuario("empresa", "empresa@prueba.co", "3004445577", "33333333", "empresa_aliada")
    emp = _token(cliente, "empresa@prueba.co")
    kit = cliente.post(f"{API}/empresa/beneficios", headers=emp, json={
        "tipo": "dinero", "nombre": "Apoyo de $50.000", "kg": 25, "cupos": 9, "hasta": "2099-01-01"}).json()["id"]
    _viaje(cliente, h, saco, cano["id"], 180)
    entregar = f"{API}/acopio/recicladores/ID-REC-001/beneficios/{kit}"
    assert cliente.post(entregar, headers=h).status_code == 201
    r = cliente.post(entregar, headers=h)
    assert r.status_code == 409 and "último saco" in r.json()["detail"]
    assert cliente.get(f"{API}/acopio/panel", headers=h).json()["recicladores"][0]["esperan_saco"] == [kit]
    _viaje(cliente, h, saco, cano["id"], 1)
    assert cliente.get(f"{API}/acopio/panel", headers=h).json()["recicladores"][0]["esperan_saco"] == []
    assert cliente.post(entregar, headers=h).status_code == 201
