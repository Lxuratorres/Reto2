# Heroica Verde · Backend

API de Heroica Verde (CODNOVA · Reto 2 «Reciclo y gano»). FastAPI + PostgreSQL (Supabase).

La arquitectura, el modelo de datos y lo que falta por hacer están en [`docs/ARQUITECTURA.md`](docs/ARQUITECTURA.md).

## 1. Crear la base de datos en Supabase

1. Crea un proyecto en Supabase.
2. Abre **SQL Editor**, pega el contenido de `database/migrations/001_esquema_inicial.sql` y dale **Run**.
3. En otra consulta, pega `database/seeds/001_catalogos.sql` y dale **Run**.
4. En otra consulta, pega `database/migrations/002_acceso.sql` y dale **Run**.
5. En otra consulta, pega `database/migrations/003_territorio.sql` y dale **Run**.
6. En **Storage**, crea un bucket llamado `heroica-verde` y márcalo como público (solo lectura).

Del 004 en adelante la API los aplica sola al arrancar.

Los documentos de los centros y los certificados van a un bucket **privado** (`heroica-verde-privado`), que la API crea sola la primera vez. Nunca lo marques como público.

Los archivos se corren **una sola vez**. Los cambios futuros van en archivos nuevos (`002_...sql`) en vez de editar el 001.

## 2. Correr la API en local

Todos los comandos se corren dentro de la carpeta `backend/` del repositorio.

```bash
python -m venv .venv
source .venv/bin/activate          # Windows: .venv\Scripts\activate
pip install -r requirements.txt
cp .env.example .env               # y llena DATABASE_URL y SECRET_KEY
python -m scripts.crear_admin --nombre "Tu nombre" --documento 1047000000 --celular 3000000000 --correo tu@correo.com
uvicorn app.main:app --reload
```

- Documentación interactiva: http://localhost:8000/docs
- Estado: http://localhost:8000/health

Para probar el front con una cuenta por rol (contraseña `heroica123`, solo en local):

```bash
python -m scripts.datos_demo
```

## 3. Conectar el front

```js
// Login
const r = await fetch(`${API}/api/v1/auth/login`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ usuario: 'correo o celular', password, recordarme }),
})
const { access_token, pagina_inicio, usuario } = await r.json()

// Peticiones con sesión
fetch(`${API}/api/v1/reportes/mios`, { headers: { Authorization: `Bearer ${access_token}` } })

// Reporte con foto
const datos = new FormData()
datos.append('foto', archivo)
datos.append('nivel', 4)
datos.append('latitud', lat)
datos.append('longitud', lng)
datos.append('residuos', 'pet')
datos.append('residuos', 'empaques')
fetch(`${API}/api/v1/reportes`, { method: 'POST', headers: { Authorization: `Bearer ${access_token}` }, body: datos })
```

Los errores llegan como `{ "detail": "mensaje para mostrar" }` (o una lista de campos cuando es 422).

## 4. Pruebas

Necesitan un PostgreSQL local (crean y borran sus propias bases `heroica_plantilla` y `heroica_prueba`):

```bash
pip install -r requirements-dev.txt
TEST_PG_URL="postgresql+psycopg://postgres:clave@localhost:5432/postgres" pytest
```
