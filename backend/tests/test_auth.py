def test_registro_comunidad_normaliza_y_deja_sesion(cliente, registro_valido):
    r = cliente.post("/api/v1/auth/registro", json=registro_valido)
    assert r.status_code == 201, r.text
    cuerpo = r.json()
    assert cuerpo["usuario"]["rol"] == "comunidad"
    assert cuerpo["usuario"]["documento"] == "1047000000"     # sin puntos
    assert cuerpo["usuario"]["celular"] == "3000000000"       # sin espacios
    assert cuerpo["pagina_inicio"] == "comunidad/reportar"
    assert "password_hash" not in cuerpo["usuario"]


def test_registro_correo_opcional(cliente, registro_valido):
    registro_valido["correo"] = None
    assert cliente.post("/api/v1/auth/registro", json=registro_valido).status_code == 201


def test_registro_duplicado_dice_que_campo(cliente, registro_valido):
    cliente.post("/api/v1/auth/registro", json=registro_valido)
    otro = {**registro_valido, "documento": "99999999", "correo": "otra@ejemplo.com"}
    r = cliente.post("/api/v1/auth/registro", json=otro)
    assert r.status_code == 409
    assert "celular" in r.json()["detail"]


def test_registro_exige_terminos_y_password_largo(cliente, registro_valido):
    r = cliente.post("/api/v1/auth/registro", json={**registro_valido, "acepta_terminos": False})
    assert r.status_code == 422
    r = cliente.post("/api/v1/auth/registro", json={**registro_valido, "password": "corta"})
    assert r.status_code == 422


def test_registro_no_permite_elegir_rol(cliente, registro_valido):
    r = cliente.post("/api/v1/auth/registro", json={**registro_valido, "rol": "admin"})
    assert r.status_code == 201
    assert r.json()["usuario"]["rol"] == "comunidad"


def test_login_con_correo_o_celular(cliente, registro_valido):
    cliente.post("/api/v1/auth/registro", json=registro_valido)
    for usuario in ["ANA@ejemplo.com", "300 000 0000"]:
        r = cliente.post("/api/v1/auth/login", json={"usuario": usuario, "password": "clave-segura-1"})
        assert r.status_code == 200, usuario
        token = r.json()["access_token"]
        yo = cliente.get("/api/v1/auth/yo", headers={"Authorization": f"Bearer {token}"})
        assert yo.json()["nombre"] == "Ana María Pérez"


def test_login_fallido_no_revela_si_existe(cliente, registro_valido):
    cliente.post("/api/v1/auth/registro", json=registro_valido)
    malo = cliente.post("/api/v1/auth/login", json={"usuario": "ana@ejemplo.com", "password": "otra-clave"})
    no_existe = cliente.post("/api/v1/auth/login", json={"usuario": "nadie@x.co", "password": "otra-clave"})
    assert malo.status_code == no_existe.status_code == 401
    assert malo.json() == no_existe.json()


def test_rutas_protegidas(cliente, comunidad_headers):
    assert cliente.get("/api/v1/auth/yo").status_code == 401
    assert cliente.get("/api/v1/auth/yo", headers={"Authorization": "Bearer basura"}).status_code == 401
    # comunidad no entra al panel admin
    assert cliente.get("/api/v1/admin/usuarios", headers=comunidad_headers).status_code == 403


def test_admin_crea_usuario_interno(cliente, admin_headers):
    org = cliente.post("/api/v1/admin/organizaciones", headers=admin_headers,
                       json={"nombre": "Hotel Bahía Real", "tipo": "empresa_aliada", "categoria": "hotel"}).json()
    datos = {"nombre": "Hotel Bahía Real", "documento": "900100002", "celular": "3105556677",
             "correo": "hotel@bahia.co", "password": "clave-segura-1", "rol": "empresa",
             "organizacion_id": org["id"]}
    r = cliente.post("/api/v1/admin/usuarios", headers=admin_headers, json=datos)
    assert r.status_code == 201, r.text
    login = cliente.post("/api/v1/auth/login", json={"usuario": "hotel@bahia.co", "password": "clave-segura-1"})
    assert login.json()["pagina_inicio"] == "empresa/resumen"


def test_admin_no_mezcla_rol_y_tipo_de_organizacion(cliente, admin_headers):
    org = cliente.post("/api/v1/admin/organizaciones", headers=admin_headers,
                       json={"nombre": "Acopio Bazurto", "tipo": "acopio"}).json()
    datos = {"nombre": "Alcaldía", "documento": "890480184", "celular": "3109998877",
             "correo": "alcaldia@ctg.gov.co", "password": "clave-segura-1", "rol": "alcaldia",
             "organizacion_id": org["id"]}
    assert cliente.post("/api/v1/admin/usuarios", headers=admin_headers, json=datos).status_code == 422
    sin_org = {**datos, "organizacion_id": None}
    assert cliente.post("/api/v1/admin/usuarios", headers=admin_headers, json=sin_org).status_code == 422


def test_usuario_desactivado_no_entra(cliente, admin_headers, registro_valido):
    nuevo = cliente.post("/api/v1/auth/registro", json=registro_valido).json()
    r = cliente.patch(f"/api/v1/admin/usuarios/{nuevo['usuario']['id']}/activo?activo=false", headers=admin_headers)
    assert r.status_code == 200
    login = cliente.post("/api/v1/auth/login", json={"usuario": "ana@ejemplo.com", "password": "clave-segura-1"})
    assert login.status_code == 403
    viejo_token = {"Authorization": f"Bearer {nuevo['access_token']}"}
    assert cliente.get("/api/v1/auth/yo", headers=viejo_token).status_code == 401
