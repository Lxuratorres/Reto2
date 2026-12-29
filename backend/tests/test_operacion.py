"""Recorrido completo: acopio -> empresa aliada -> lotes -> transformadora -> alcaldía -> comunidad -> Carey."""

import io
import json
from datetime import date, timedelta

from app.services.comun import hoy
from tests.conftest import _crear_usuario, _token

API = "/api/v1"
FOTO = ("foto.jpg", io.BytesIO(b"\xff\xd8\xff\xe0" + b"0" * 64), "image/jpeg")
MANANA = str(date.today() + timedelta(days=30))


def _sesiones(cliente, admin_headers):
    _crear_usuario("acopio", "acopio@prueba.co", "3004445566", "22222222", "acopio")
    _crear_usuario("empresa", "empresa@prueba.co", "3004445577", "33333333", "empresa_aliada")
    _crear_usuario("transformadora", "planta@prueba.co", "3004445588", "44444444", "transformadora")
    _crear_usuario("alcaldia", "alcaldia@prueba.co", "3004445599", "55555555", "alcaldia")
    cliente.post(f"{API}/admin/codigos", headers=admin_headers, json={"tipo": "carnet", "cantidad": 2})
    cliente.post(f"{API}/admin/codigos", headers=admin_headers, json={"tipo": "saco", "cantidad": 2})
    return {r: _token(cliente, f"{c}@prueba.co") for r, c in
            (("acopio", "acopio"), ("empresa", "empresa"), ("planta", "planta"), ("alcaldia", "alcaldia"))}


def _recibir(cliente, h, saco, origen, grado, lineas, beneficios=()):
    datos = {"saco": saco, "origen": origen, "grado": grado, "lineas": json.dumps(lineas)}
    if beneficios:
        datos["beneficios"] = list(beneficios)
    return cliente.post(f"{API}/acopio/entregas", headers=h, data=datos)


def test_recorrido_completo(cliente, admin_headers, comunidad_headers):
    s = _sesiones(cliente, admin_headers)
    aco, emp, pla, alc = s["acopio"], s["empresa"], s["planta"], s["alcaldia"]

    # Empresa aliada: beneficio, reto y material listo
    r = cliente.post(f"{API}/empresa/beneficios", headers=emp, json={
        "tipo": "alimentacion", "nombre": "Mercado básico", "kg": 10, "cupos": 5, "hasta": MANANA})
    assert r.status_code == 201, r.text
    beneficio_id = r.json()["id"]
    r = cliente.post(f"{API}/empresa/retos", headers=emp, json={
        "nombre": "Costa limpia", "kg_objetivo": 12, "inicio": str(date.today() - timedelta(days=1)), "fin": MANANA,
        "premio": "Mercado familiar", "cupos": 30})
    assert r.status_code == 201, r.text
    reto_id = r.json()["id"]
    r = cliente.post(f"{API}/empresa/material", headers=emp, data={
        "materiales": ["PET", "HDPE"], "kg": "40", "direccion": "Hotel, Bocagrande", "horario": "Lun a vie"},
        files={"foto": FOTO})
    assert r.status_code == 201, r.text

    # Acopio: persona, grupo, reto
    r = cliente.post(f"{API}/acopio/recicladores", headers=aco, data={"nombre": "María López", "carnet": "id-rec-001"})
    assert r.status_code == 201, r.text
    assert cliente.post(f"{API}/acopio/recicladores", headers=aco,
                        data={"nombre": "Otra", "carnet": "ID-REC-001"}).status_code == 409
    r = cliente.post(f"{API}/acopio/grupos", headers=aco, json={"nombre": "Las Palmeras", "tipo": "asociacion"})
    assert r.status_code == 201, r.text
    grupo_id = r.json()["id"]
    assert cliente.put(f"{API}/acopio/recicladores/ID-REC-001/grupo", headers=aco,
                       json={"grupo_id": grupo_id}).status_code == 200
    assert cliente.post(f"{API}/acopio/grupos/{grupo_id}/retos/{reto_id}", headers=aco).status_code == 201
    assert cliente.post(f"{API}/acopio/grupos/{grupo_id}/retos/{reto_id}", headers=aco).status_code == 409

    panel = cliente.get(f"{API}/acopio/panel", headers=aco).json()
    zona = next(z for z in panel["zonas"] if z["nombre"] == "Caño Juan Angola")   # nivel 5: paga bono
    assert panel["sacos_libres"] == ["CTG-SAC-001", "CTG-SAC-002"] and len(panel["puntos_limpios"]) == 1

    # Saco a una zona crítica y recepción: pago + bono + reto + beneficio
    r = cliente.post(f"{API}/acopio/sacos/entregar", headers=aco,
                     json={"carnet": "ID-REC-001", "saco": "CTG-SAC-001", "zona_id": zona["id"]})
    assert r.status_code == 201, r.text
    assert cliente.post(f"{API}/acopio/sacos/entregar", headers=aco, json={
        "carnet": "ID-REC-001", "saco": "CTG-SAC-002", "zona_id": zona["id"]}).status_code == 409
    assert _recibir(cliente, aco, "CTG-SAC-001", "cano_canal", "A", [{"material": "PET", "kg": 1}]).status_code == 422
    r = _recibir(cliente, aco, "CTG-SAC-001", "cano_canal", "B", [
        {"material": "PET", "kg": 10}, {"material": "HDPE", "kg": 2.5}, {"material": "Mixto", "kg": 3, "aceptado": False},
    ], [beneficio_id])
    assert r.status_code == 201, r.text
    recibo = r.json()
    assert recibo["kg_aceptados"] == 12.5 and recibo["kg_rechazados"] == 3
    assert recibo["bono_zona"] == 2500                                   # 12,5 kg x $200
    assert recibo["total_pagado"] == 10 * 1530 + round(2.5 * 1700) + 2500
    assert recibo["beneficios_entregados"] == ["Mercado básico"] and recibo["retos_cumplidos"] == ["Costa limpia"]
    assert _recibir(cliente, aco, "CTG-SAC-001", "playa", "B", [{"material": "PET", "kg": 1}]).status_code == 409

    panel = cliente.get(f"{API}/acopio/panel", headers=aco).json()
    persona = panel["recicladores"][0]
    assert persona["saco"] is None and persona["progreso"][beneficio_id] == 2.5   # 12,5 - 10 del beneficio
    assert panel["grupos"][0]["reto"]["kg"] == 12.5 and panel["grupos"][0]["reto"]["cumplido"]
    assert panel["dia"]["pagado"] == recibo["total_pagado"] and panel["dia"]["kg_zonas_altas"] == 12.5
    assert {(i["material"], i["grado"], i["kg"]) for i in panel["inventario"]} == {("PET", "B", 10), ("HDPE", "B", 2.5)}
    assert next(z for z in panel["zonas"] if z["id"] == zona["id"])["kg_actuales"] == zona["kg_actuales"] - 15.5
    assert cliente.post(f"{API}/acopio/recicladores/ID-REC-001/beneficios/{beneficio_id}",
                        headers=aco).status_code == 409                   # ya no le alcanzan los kilos

    # Punto limpio (hotel): Grado A
    punto = panel["puntos_limpios"][0]
    assert cliente.post(f"{API}/acopio/sacos/entregar", headers=aco, json={
        "carnet": "ID-REC-001", "saco": "CTG-SAC-002", "publicacion_id": punto["id"]}).status_code == 201
    assert _recibir(cliente, aco, "CTG-SAC-002", "comercio", "A", [{"material": "PET", "kg": 38}]).status_code == 201
    empresa = cliente.get(f"{API}/empresa/panel", headers=emp).json()
    assert empresa["publicaciones"][0]["estado"] == "recogido" and empresa["publicaciones"][0]["kg"] == 38
    assert empresa["beneficios"][0]["usados"] == 1 and empresa["metas_cumplidas"] == 1
    assert empresa["kg_grado_a"] == 38

    # Lotes: publicado -> reservado por la transformadora -> despachado -> recibido en planta
    r = cliente.post(f"{API}/acopio/lotes", headers=aco, json={"material": "PET", "grado": "A"})
    assert r.status_code == 201 and r.json()["kg"] == 38, r.text
    lote_id, codigo = r.json()["id"], r.json()["codigo"]
    assert cliente.post(f"{API}/acopio/lotes", headers=aco, json={"material": "PET", "grado": "A"}).status_code == 409
    r = cliente.post(f"{API}/acopio/lotes/{lote_id}/certificado", headers=aco,
                     data={"numero": "C-1", "emisor": "Acopio", "fecha": str(hoy())},
                     files={"archivo": ("c.pdf", b"%PDF-1.4", "application/pdf")})
    assert r.status_code == 201, r.text
    planta = cliente.get(f"{API}/transformadora/panel", headers=pla).json()
    assert [l["codigo"] for l in planta["lotes"]] == [codigo] and planta["lotes"][0]["origen"]
    r = cliente.post(f"{API}/transformadora/lotes/{lote_id}/reservar", headers=pla)
    assert r.status_code == 201, r.text
    pedido_id = r.json()["id"]
    assert cliente.post(f"{API}/transformadora/lotes/{lote_id}/reservar", headers=pla).status_code == 409
    assert cliente.post(f"{API}/transformadora/pedidos/{pedido_id}/recibir", headers=pla,
                        json={"kg_recibidos": 38, "kg_aceptados": 37}).status_code == 409   # aún no sale
    assert cliente.post(f"{API}/acopio/lotes/{lote_id}/despachar", headers=aco).status_code == 200
    assert cliente.post(f"{API}/transformadora/pedidos/{pedido_id}/recibir", headers=pla,
                        json={"kg_recibidos": 38, "kg_aceptados": 39}).status_code == 422
    assert cliente.post(f"{API}/transformadora/pedidos/{pedido_id}/recibir", headers=pla,
                        json={"kg_recibidos": 38, "kg_aceptados": 37}).status_code == 200

    # Pedido a la medida: el acopio lo arma con el inventario
    r = cliente.post(f"{API}/transformadora/pedidos", headers=pla,
                     json={"material": "PET", "grado": "B", "kg": 8, "fecha": MANANA})
    assert r.status_code == 201, r.text
    assert cliente.post(f"{API}/acopio/pedidos/{r.json()['id']}/preparar", headers=aco).status_code == 200
    r2 = cliente.post(f"{API}/acopio/lotes", headers=aco, json={"pedido_id": r.json()["id"]})
    assert r2.status_code == 201 and r2.json()["estado"] == "reservado" and r2.json()["kg"] == 8, r2.text
    panel = cliente.get(f"{API}/acopio/panel", headers=aco).json()
    assert {(i["material"], i["kg"]) for i in panel["inventario"]} == {("PET", 2), ("HDPE", 2.5)}

    # Historial público del QR (sin sesión)
    h = cliente.get(f"{API}/lotes/{codigo.lower()}")
    assert h.status_code == 200, h.text
    assert [e["estado"] for e in h.json()["eventos"]] == [
        "recolectado", "verificado", "publicado", "reservado", "vendido", "entregado"]
    assert cliente.get(f"{API}/lotes/HV-1").status_code == 404
    planta = cliente.get(f"{API}/transformadora/panel", headers=pla).json()
    assert planta["entregas"]["total"] == 1 and planta["meses"][-1][1] == 38 and planta["origenes"]

    # Alcaldía: solo lectura, con todo lo anterior
    a = cliente.get(f"{API}/alcaldia/panel", headers=alc).json()
    assert a["kg"] == 50.5 and a["metas_cumplidas"] == 1 and a["recicladores"] == {"solos": 0, "en_grupos": 1}
    assert a["beneficios"] == [["Alimentación", 1]] and len(a["empresas"]) == 2
    assert cliente.get(f"{API}/alcaldia/panel", headers=aco).status_code == 403
    assert cliente.get(f"{API}/acopio/panel", headers=alc).status_code == 403
    assert cliente.post(f"{API}/empresa/beneficios", headers=alc, json={}).status_code == 403

    # Carey responde con datos reales para cada rol (sin llave usa el respaldo)
    for headers in (aco, emp, pla, alc, admin_headers, comunidad_headers):
        r = cliente.post(f"{API}/carey", headers=headers, json={})
        assert r.status_code == 200 and r.json()["datos_clave"] and r.json()["fuente"] == "respaldo", r.text
    assert cliente.post(f"{API}/carey", json={}).status_code == 401


def test_premios_de_comunidad(cliente, admin_headers, comunidad_headers):
    b = cliente.get(f"{API}/comunidad/beneficios", headers=comunidad_headers).json()
    assert b["saldo"] == 0 and [p["reportes_requeridos"] for p in b["premios"]] == [5, 10, 25]
    huerto = b["premios"][0]["id"]
    assert cliente.post(f"{API}/comunidad/beneficios/{huerto}/canjear", headers=comunidad_headers).status_code == 409
    for _ in range(6):
        r = cliente.post(f"{API}/reportes", headers=comunidad_headers, data={"nivel": "3", "lugar": "Bocagrande"},
                         files={"foto": ("f.jpg", io.BytesIO(b"\xff\xd8\xff\xe0" + b"0" * 64), "image/jpeg")})
        assert r.status_code == 201, r.text
        assert cliente.post(f"{API}/admin/reportes/{r.json()['id']}/validar", headers=admin_headers).status_code == 200
    b = cliente.get(f"{API}/comunidad/beneficios", headers=comunidad_headers).json()
    assert b["saldo"] == 6 and b["premios"][0]["alcanza"] and b["siguiente"]["faltan"] == 4
    r = cliente.post(f"{API}/comunidad/beneficios/{huerto}/canjear", headers=comunidad_headers)
    assert r.status_code == 201 and r.json()["codigo"].startswith("CNJ-"), r.text
    b = cliente.get(f"{API}/comunidad/beneficios", headers=comunidad_headers).json()
    assert b["saldo"] == 1 and len(b["canjes"]) == 1
    assert cliente.post(f"{API}/comunidad/beneficios/{huerto}/canjear", headers=comunidad_headers).status_code == 409
