"""Subida a Supabase Storage (sin red: se intercepta la llamada)."""
import httpx


def test_sube_a_supabase_con_tipo_correcto(cliente, comunidad_headers, monkeypatch):
    from app.core.config import get_settings
    s = get_settings()
    monkeypatch.setattr(s, "storage_backend", "supabase")
    monkeypatch.setattr(s, "supabase_url", "https://proyecto.supabase.co")
    monkeypatch.setattr(s, "supabase_service_key", "llave-de-prueba")
    llamadas = []

    async def falso_post(self, url, content=None, headers=None):
        llamadas.append((url, headers))
        return httpx.Response(200, json={"Key": "ok"})

    monkeypatch.setattr(httpx.AsyncClient, "post", falso_post)
    r = cliente.post("/api/v1/reportes", headers=comunidad_headers, data={"nivel": "3", "lugar": "Manga"},
                     files={"foto": ("IMG_1.JPG", b"\xff\xd8\xff\xe0 foto", "application/octet-stream")})
    assert r.status_code == 201, r.text
    url, headers = llamadas[0]
    assert url.startswith("https://proyecto.supabase.co/storage/v1/object/heroica-verde/reportes/")
    assert headers["Content-Type"] == "image/jpeg" and headers["apikey"] == "llave-de-prueba"
    assert r.json()["fotos"][0].startswith("https://proyecto.supabase.co/storage/v1/object/public/heroica-verde/")
