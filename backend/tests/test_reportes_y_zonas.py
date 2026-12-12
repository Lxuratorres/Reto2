import io

FOTO = ("basura.jpg", io.BytesIO(b"\xff\xd8\xff\xe0 imagen de prueba"), "image/jpeg")


def _foto():
    nombre, contenido, tipo = FOTO
    contenido.seek(0)
    return {"foto": (nombre, contenido.read(), tipo)}


def test_mapa_publico_ordena_por_nivel(cliente):
    zonas = cliente.get("/api/v1/zonas").json()
    assert [z["nivel_actual"] for z in zonas] == [5, 4, 3, 2, 1]
    cano = zonas[0]
    assert cano["nombre"] == "Caño Juan Angola"
    assert cano["reduccion_pct"] == 61          # (820 - 320) / 820, igual que la tabla de la Alcaldía


def test_catalogos(cliente):
    barrios = cliente.get("/api/v1/catalogos/barrios").json()
    assert {"Bocagrande", "Getsemaní"} <= {b["nombre"] for b in barrios}
    opciones = cliente.get("/api/v1/catalogos/opciones").json()
    assert {"valor": "pet", "etiqueta": "PET (botellas)"} in opciones["residuos"]


def test_reporte_detecta_zona_por_gps(cliente, comunidad_headers):
    # Muy cerca del Caño Juan Angola
    datos = {"nivel": "4", "latitud": "10.4210", "longitud": "-75.5372", "residuos": ["pet", "empaques"]}
    r = cliente.post("/api/v1/reportes", headers=comunidad_headers, data=datos, files=_foto())
    assert r.status_code == 201, r.text
    rep = r.json()
    assert rep["zona"] == "Caño Juan Angola"
    assert rep["estado"] == "en_revision"
    assert rep["codigo"].startswith("REP-")
    assert sorted(rep["residuos"]) == ["empaques", "pet"]
    assert rep["fotos"][0].startswith("/archivos/reportes/")
    assert cliente.get(rep["fotos"][0]).status_code == 200


def test_reporte_lejos_de_zonas_usa_barrio_del_usuario(cliente, comunidad_headers):
    datos = {"nivel": "2", "latitud": "4.7110", "longitud": "-74.0721"}   # Bogotá
    rep = cliente.post("/api/v1/reportes", headers=comunidad_headers, data=datos, files=_foto()).json()
    assert rep["zona"] is None
    assert rep["barrio"] == "Bocagrande"


def test_reporte_valida_foto_y_nivel(cliente, comunidad_headers):
    pdf = {"foto": ("doc.pdf", b"%PDF", "application/pdf")}
    assert cliente.post("/api/v1/reportes", headers=comunidad_headers, data={"nivel": "3"}, files=pdf).status_code == 422
    assert cliente.post("/api/v1/reportes", headers=comunidad_headers, data={"nivel": "7"},
                        files=_foto()).status_code == 422
    assert cliente.post("/api/v1/reportes", headers=comunidad_headers, data={"nivel": "3"}).status_code == 422


def test_solo_comunidad_reporta(cliente, acopio_headers):
    r = cliente.post("/api/v1/reportes", headers=acopio_headers, data={"nivel": "3"}, files=_foto())
    assert r.status_code == 403


def test_flujo_validacion_actualiza_nivel_de_zona(cliente, comunidad_headers, admin_headers):
    # La Boquilla está en nivel 2; la comunidad reporta nivel 5
    datos = {"nivel": "5", "latitud": "10.4806", "longitud": "-75.4891"}
    rep = cliente.post("/api/v1/reportes", headers=comunidad_headers, data=datos, files=_foto()).json()

    pendientes = cliente.get("/api/v1/admin/reportes/pendientes", headers=admin_headers).json()
    assert [p["id"] for p in pendientes] == [rep["id"]]

    r = cliente.post(f"/api/v1/admin/reportes/{rep['id']}/validar", headers=admin_headers)
    assert r.status_code == 200 and r.json()["estado"] == "en_recoleccion"

    boquilla = next(z for z in cliente.get("/api/v1/zonas").json() if z["nombre"] == "La Boquilla")
    assert boquilla["nivel_actual"] == 5
    assert boquilla["reportes_7_dias"] == 1

    # No se puede revisar dos veces
    assert cliente.post(f"/api/v1/admin/reportes/{rep['id']}/validar", headers=admin_headers).status_code == 409
    assert cliente.get("/api/v1/admin/reportes/pendientes", headers=admin_headers).json() == []


def test_rechazo_exige_motivo_y_no_toca_la_zona(cliente, comunidad_headers, admin_headers):
    datos = {"nivel": "5", "latitud": "10.4005", "longitud": "-75.5555"}   # Bocagrande, nivel 3
    rep = cliente.post("/api/v1/reportes", headers=comunidad_headers, data=datos, files=_foto()).json()
    url = f"/api/v1/admin/reportes/{rep['id']}/rechazar"
    assert cliente.post(url, headers=admin_headers, json={"motivo": ""}).status_code == 422
    r = cliente.post(url, headers=admin_headers, json={"motivo": "La foto no se ve bien"})
    assert r.json()["estado"] == "rechazado"
    bocagrande = next(z for z in cliente.get("/api/v1/zonas").json() if z["nombre"] == "Bocagrande")
    assert bocagrande["nivel_actual"] == 3
    conteo = cliente.get("/api/v1/admin/reportes/conteo", headers=admin_headers).json()
    assert {"fuente": "comunidad", "pendientes": 0, "validados": 0, "rechazados": 1} in conteo


def test_mis_reportes_y_meta_de_beneficio(cliente, comunidad_headers, admin_headers):
    ids = []
    for _ in range(3):
        datos = {"nivel": "3", "latitud": "10.4420", "longitud": "-75.5350"}
        ids.append(cliente.post("/api/v1/reportes", headers=comunidad_headers, data=datos, files=_foto()).json()["id"])
    cliente.post(f"/api/v1/admin/reportes/{ids[0]}/validar", headers=admin_headers)
    cliente.post(f"/api/v1/admin/reportes/{ids[1]}/validar", headers=admin_headers)

    mios = cliente.get("/api/v1/reportes/mios", headers=comunidad_headers).json()
    assert mios["resumen"]["enviados"] == 3
    assert mios["resumen"]["verificados"] == 2
    assert mios["resumen"]["porcentaje_verificados"] == 67
    assert mios["resumen"]["faltan_para_beneficio"] == 8      # meta de 10 reportes verificados
    assert len(mios["reportes"]) == 3


def test_admin_gestiona_zonas(cliente, admin_headers, comunidad_headers):
    nueva = {"nombre": "Playa de Crespo", "tipo": "playa", "kg_linea_base": 300}
    assert cliente.post("/api/v1/zonas", json=nueva, headers=comunidad_headers).status_code == 403
    r = cliente.post("/api/v1/zonas", json=nueva, headers=admin_headers)
    assert r.status_code == 201
    zona = r.json()
    assert zona["nivel_actual"] is None and float(zona["kg_actuales"]) == 300
    assert cliente.post("/api/v1/zonas", json=nueva, headers=admin_headers).status_code == 409
    r = cliente.patch(f"/api/v1/zonas/{zona['id']}", json={"kg_actuales": 150}, headers=admin_headers)
    assert r.json()["reduccion_pct"] == 50


def test_precios_por_kg(cliente, admin_headers):
    tabla = cliente.get("/api/v1/admin/precios", headers=admin_headers).json()
    assert tabla["bono_zona_kg"] == 200
    assert {"material": "HDPE", "grado_a": 1700, "grado_b": 1700} in tabla["precios"]
    tabla["precios"][0]["grado_a"] = 1600
    tabla["bono_zona_kg"] = 250
    nueva = cliente.put("/api/v1/admin/precios", headers=admin_headers, json=tabla).json()
    assert nueva["precios"][0]["grado_a"] == 1600 and nueva["bono_zona_kg"] == 250
