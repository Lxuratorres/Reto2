FOTO = ("foto.jpg", b"\xff\xd8\xff\xe0 imagen", "image/jpeg")


def test_mi_zona_por_gps(cliente, comunidad_headers, admin_headers):
    for nivel in ("5", "3"):
        cliente.post("/api/v1/reportes", headers=comunidad_headers,
                     data={"nivel": nivel, "lugar": "Caño Juan Angola"}, files={"foto": FOTO})
    pend = cliente.get("/api/v1/admin/reportes/pendientes", headers=admin_headers).json()
    cliente.post(f"/api/v1/admin/reportes/{pend[0]['id']}/validar", headers=admin_headers)

    r = cliente.get("/api/v1/lugares/mi-zona?lat=10.4207&lng=-75.5371", headers=comunidad_headers)
    assert r.status_code == 200, r.text
    z = r.json()
    assert z["nombre"] == "Caño Juan Angola" and z["origen"] == "gps" and z["tipo"] == "zona"
    assert z["activos"] == 2 and z["criticos"] == 1 and z["vecinos"] == 1
    assert z["nivel_promedio"] == 4.0 and z["total"] == 2 and z["respuesta_dias"] is not None


def test_mi_zona_sin_gps_usa_barrio_y_lejos_avisa(cliente, comunidad_headers):
    z = cliente.get("/api/v1/lugares/mi-zona", headers=comunidad_headers).json()
    assert z["nombre"] == "Bocagrande" and z["origen"] == "registro"   # Bocagrande es zona y barrio
    lejos = cliente.get("/api/v1/lugares/mi-zona?lat=4.71&lng=-74.07", headers=comunidad_headers)
    assert lejos.status_code == 200
    f = lejos.json()
    assert f["tipo"] == "fuera" and f["latitud"] == 4.71 and f["cercana"] and f["distancia_km"] > 3
    lista = cliente.get("/api/v1/lugares/mi-zona?lugar=Getsemaní", headers=comunidad_headers).json()
    assert lista["tipo"] == "barrio" and lista["activos"] == 0 and lista["nivel_promedio"] is None


def test_fotos_de_celular_sin_tipo(cliente, comunidad_headers):
    # Algunos celulares mandan el tipo vacío o genérico: se reconoce por el contenido o el nombre
    for archivo in [("IMG_001", b"\xff\xd8\xff\xe0 jpg", "application/octet-stream"),
                    ("IMG_002.HEIC", b"\x00\x00\x00\x18ftypheic", ""),
                    ("foto.heif", b"\x00\x00\x00\x18ftypmif1", "image/heif")]:
        r = cliente.post("/api/v1/reportes", headers=comunidad_headers,
                         data={"nivel": "2", "lugar": "Manga"}, files={"foto": archivo})
        assert r.status_code == 201, (archivo[0], r.text)
    texto = cliente.post("/api/v1/reportes", headers=comunidad_headers, data={"nivel": "2", "lugar": "Manga"},
                         files={"foto": ("nota.txt", b"hola", "text/plain")})
    assert texto.status_code == 422
