def test_generar_codigos_seguidos(cliente, admin_headers):
    r = cliente.post("/api/v1/admin/codigos", headers=admin_headers, json={"tipo": "carnet", "cantidad": 3})
    assert r.status_code == 201
    assert [c["codigo"] for c in r.json()] == ["ID-REC-001", "ID-REC-002", "ID-REC-003"]
    r = cliente.post("/api/v1/admin/codigos", headers=admin_headers, json={"tipo": "carnet", "cantidad": 2})
    assert [c["codigo"] for c in r.json()] == ["ID-REC-004", "ID-REC-005"]
    sacos = cliente.post("/api/v1/admin/codigos", headers=admin_headers, json={"tipo": "saco", "cantidad": 1}).json()
    assert sacos[0]["codigo"] == "CTG-SAC-001" and sacos[0]["estado"] == "sin_asignar"
    assert len(cliente.get("/api/v1/admin/codigos?tipo=carnet", headers=admin_headers).json()) == 5


def test_estado_y_limites(cliente, admin_headers, comunidad_headers):
    cliente.post("/api/v1/admin/codigos", headers=admin_headers, json={"tipo": "saco", "cantidad": 1})
    r = cliente.patch("/api/v1/admin/codigos/ctg-sac-001", headers=admin_headers, json={"estado": "danado"})
    assert r.status_code == 200 and r.json()["estado"] == "danado"
    assert cliente.patch("/api/v1/admin/codigos/CTG-SAC-999", headers=admin_headers,
                         json={"estado": "danado"}).status_code == 404
    assert cliente.post("/api/v1/admin/codigos", headers=admin_headers,
                        json={"tipo": "saco", "cantidad": 501}).status_code == 422
    assert cliente.get("/api/v1/admin/codigos", headers=comunidad_headers).status_code == 403
