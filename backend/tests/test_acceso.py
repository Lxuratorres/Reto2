"""Parte 1 · Identidad y acceso: reglas de seguridad nuevas."""


def _login(cliente, usuario, password="clave-segura-1"):
    return cliente.post("/api/v1/auth/login", json={"usuario": usuario, "password": password})


def _h(token):
    return {"Authorization": f"Bearer {token}"}


def test_registro_con_nombre_de_barrio_como_lo_manda_el_front(cliente, registro_valido):
    datos = {**registro_valido, "barrio_id": None, "barrio": "getsemaní"}
    r = cliente.post("/api/v1/auth/registro", json=datos)
    assert r.status_code == 201, r.text
    malo = {**registro_valido, "barrio_id": None, "barrio": "Barrio que no existe",
            "documento": "55555555", "celular": "3115555555", "correo": None}
    assert cliente.post("/api/v1/auth/registro", json=malo).status_code == 422


def test_paginas_de_inicio_iguales_al_front(cliente, admin_headers):
    r = _login(cliente, "admin@prueba.co")
    assert r.json()["pagina_inicio"] == "admin/resumen"


def test_bloqueo_tras_cinco_intentos(cliente, registro_valido):
    cliente.post("/api/v1/auth/registro", json=registro_valido)
    for _ in range(5):
        assert _login(cliente, "ana@ejemplo.com", "mala-clave").status_code == 401
    # bloqueada: ni siquiera la clave correcta entra
    r = _login(cliente, "ana@ejemplo.com")
    assert r.status_code == 429
    assert "min" in r.json()["detail"]


def test_usuario_interno_debe_cambiar_password(cliente, admin_headers):
    org = cliente.post("/api/v1/admin/organizaciones", headers=admin_headers,
                       json={"nombre": "Acopio Bazurto", "tipo": "acopio"}).json()
    cliente.post("/api/v1/admin/usuarios", headers=admin_headers, json={
        "nombre": "Operador", "documento": "33333333", "celular": "3123334455",
        "correo": "operador@acopio.co", "password": "temporal-123", "rol": "acopio",
        "organizacion_id": org["id"]})

    sesion = _login(cliente, "operador@acopio.co", "temporal-123").json()
    assert sesion["usuario"]["debe_cambiar_password"] is True
    viejo = _h(sesion["access_token"])
    # Puede ver sus datos, pero no usar el panel hasta cambiarla
    assert cliente.get("/api/v1/auth/yo", headers=viejo).status_code == 200
    bloqueado = cliente.get("/api/v1/zonas/00000000-0000-0000-0000-000000000000", headers=viejo)
    assert bloqueado.status_code == 404   # ruta pública: no aplica
    assert cliente.get("/api/v1/admin/usuarios", headers=viejo).status_code == 403

    r = cliente.post("/api/v1/auth/cambiar-password", headers=viejo,
                     json={"password_actual": "temporal-123", "password_nueva": "mi-clave-propia-1"})
    assert r.status_code == 200
    assert r.json()["usuario"]["debe_cambiar_password"] is False
    # El token viejo ya no sirve; el nuevo sí
    assert cliente.get("/api/v1/auth/yo", headers=viejo).status_code == 401
    assert cliente.get("/api/v1/auth/yo", headers=_h(r.json()["access_token"])).status_code == 200
    assert _login(cliente, "operador@acopio.co", "mi-clave-propia-1").status_code == 200


def test_cambiar_password_exige_la_actual(cliente, comunidad_headers):
    r = cliente.post("/api/v1/auth/cambiar-password", headers=comunidad_headers,
                     json={"password_actual": "otra", "password_nueva": "nueva-clave-12"})
    assert r.status_code == 422


def test_admin_restablece_y_desbloquea(cliente, admin_headers, registro_valido):
    nuevo = cliente.post("/api/v1/auth/registro", json=registro_valido).json()
    for _ in range(5):
        _login(cliente, "ana@ejemplo.com", "mala-clave")
    r = cliente.post(f"/api/v1/admin/usuarios/{nuevo['usuario']['id']}/password-temporal",
                     headers=admin_headers, json={"password_temporal": "temporal-456"})
    assert r.status_code == 200
    sesion = _login(cliente, "ana@ejemplo.com", "temporal-456")
    assert sesion.status_code == 200
    assert sesion.json()["usuario"]["debe_cambiar_password"] is True


def test_desactivar_organizacion_saca_a_sus_usuarios(cliente, admin_headers):
    org = cliente.post("/api/v1/admin/organizaciones", headers=admin_headers,
                       json={"nombre": "Transformadora Marea", "tipo": "transformadora"}).json()
    cliente.post("/api/v1/admin/usuarios", headers=admin_headers, json={
        "nombre": "Marea", "documento": "900100004", "celular": "3127778899",
        "correo": "marea@planta.co", "password": "temporal-123", "rol": "transformadora",
        "organizacion_id": org["id"]})
    r = cliente.patch(f"/api/v1/admin/organizaciones/{org['id']}", headers=admin_headers, json={"activa": False})
    assert r.status_code == 200
    assert _login(cliente, "marea@planta.co", "temporal-123").status_code == 403
