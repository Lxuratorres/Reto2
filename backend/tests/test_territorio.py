"""Parte 2 · Territorio y reportes."""

FOTO = ("foto.jpg", b"\xff\xd8\xff\xe0 imagen", "image/jpeg")


def _zona(cliente, nombre):
    return next(z for z in cliente.get("/api/v1/zonas").json() if z["nombre"] == nombre)


def test_reporte_con_lugar_por_nombre_y_referencia(cliente, comunidad_headers):
    datos = {"nivel": "4", "lugar": "caño juan angola", "referencia": "  junto al puente peatonal ",
             "residuos": ["pet", "icopor"]}
    rep = cliente.post("/api/v1/reportes", headers=comunidad_headers, data=datos, files={"foto": FOTO}).json()
    assert rep["zona"] == "Caño Juan Angola" and rep["barrio"] is None
    assert rep["referencia"] == "junto al puente peatonal"

    # Un barrio que no es zona monitoreada queda como barrio
    datos = {"nivel": "2", "lugar": "Getsemaní"}
    rep = cliente.post("/api/v1/reportes", headers=comunidad_headers, data=datos, files={"foto": FOTO}).json()
    assert rep["zona"] is None and rep["barrio"] == "Getsemaní"

    malo = {"nivel": "2", "lugar": "Narnia"}
    r = cliente.post("/api/v1/reportes", headers=comunidad_headers, data=malo, files={"foto": FOTO})
    assert r.status_code == 422


def test_vuelo_de_dron_queda_pendiente_y_se_valida(cliente, admin_headers):
    marbella = _zona(cliente, "Playa de Marbella")
    archivos = [("fotos", FOTO), ("fotos", ("b.png", b"\x89PNG imagen", "image/png"))]
    r = cliente.post("/api/v1/admin/vuelos", headers=admin_headers,
                     data={"zona_id": marbella["id"], "nivel": "5"}, files=archivos)
    assert r.status_code == 201, r.text
    vuelo = r.json()
    assert vuelo["codigo"].startswith("DRN-") and vuelo["fotos"] == 2 and vuelo["estado"] == "pendiente"

    pendientes = cliente.get("/api/v1/admin/reportes/pendientes", headers=admin_headers).json()
    assert len(pendientes) == 1
    rep = pendientes[0]
    assert rep["fuente"] == "dron" and rep["vuelo"] == vuelo["codigo"] and len(rep["fotos"]) == 2

    cliente.post(f"/api/v1/admin/reportes/{rep['id']}/validar", headers=admin_headers)
    assert cliente.get("/api/v1/admin/vuelos", headers=admin_headers).json()[0]["estado"] == "validada"
    marbella = _zona(cliente, "Playa de Marbella")
    assert marbella["nivel_actual"] == 5 and marbella["reportes_7_dias"] == 1


def test_vuelo_exige_imagenes_y_solo_admin(cliente, admin_headers, comunidad_headers):
    zona = _zona(cliente, "Bocagrande")
    datos = {"zona_id": zona["id"], "nivel": "3"}
    assert cliente.post("/api/v1/admin/vuelos", headers=admin_headers, data=datos).status_code == 422
    r = cliente.post("/api/v1/admin/vuelos", headers=comunidad_headers, data=datos, files=[("fotos", FOTO)])
    assert r.status_code == 403


def test_reportes_7_dias_cuenta_solo_validados(cliente, comunidad_headers):
    datos = {"nivel": "3", "lugar": "Bocagrande"}
    cliente.post("/api/v1/reportes", headers=comunidad_headers, data=datos, files={"foto": FOTO})
    assert _zona(cliente, "Bocagrande")["reportes_7_dias"] == 0   # pendiente: todavía no cuenta
