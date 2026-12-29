# Arquitectura del backend · Heroica Verde

## Decisión

**FastAPI (Python 3.12+) + PostgreSQL en Supabase + Supabase Storage para las fotos.**

- La información es muy relacional (un kilo pasa de reciclador → saco → entrega → lote → pedido → planta) y la trazabilidad depende de esas relaciones. Eso es SQL, no documentos; por eso Supabase (PostgreSQL) y no Firebase.
- El front **nunca** habla directo con la base. Todo pasa por la API, que valida roles y reglas. En Supabase se activa RLS sin políticas, así la llave pública no sirve para leer ni escribir.
- La autenticación es propia (JWT), porque el login es con **correo o celular** + contraseña y el correo es opcional para la comunidad. Supabase Auth obligaría a correo o a OTP por SMS (de pago).

```
Front (Next.js)  ──HTTP/JSON──►  API FastAPI  ──SQL──►  PostgreSQL (Supabase)
     │                               │
     │  fotos: multipart/form-data   └──HTTP──►  Supabase Storage (bucket heroica-verde)
```

## Estructura de carpetas

```
heroica-verde-backend/
├── app/
│   ├── main.py                 # crea la app, CORS, /health, monta /archivos
│   ├── core/
│   │   ├── config.py           # variables de entorno (.env)
│   │   ├── database.py         # motor SQLAlchemy y sesión por petición
│   │   ├── security.py         # bcrypt + JWT
│   │   └── deps.py             # usuario_actual, requiere_rol(...), Admin, Comunidad
│   ├── models/                 # SQLAlchemy: una clase por tabla (espejo del SQL)
│   │   ├── enums.py            # mismos valores que los `create type` del SQL
│   │   ├── core.py             # barrios, zonas, organizaciones, usuarios
│   │   ├── reportes.py         # reportes, fotos, residuos, vuelos de dron
│   │   ├── acopio.py           # QR, recicladores, grupos, sacos, entregas, precios
│   │   ├── marketplace.py      # pedidos, lotes, trazabilidad
│   │   └── beneficios.py       # beneficios, canjes, retos
│   ├── schemas/                # Pydantic: qué entra y qué sale de cada endpoint
│   ├── services/               # reglas de negocio (aquí va la lógica, no en las rutas)
│   └── api/
│       ├── router.py           # junta todo bajo /api/v1
│       └── routes/             # un archivo por módulo
├── database/
│   ├── migrations/001_esquema_inicial.sql   # fuente de verdad del esquema
│   └── seeds/001_catalogos.sql              # barrios, zonas piloto, precios
├── scripts/
│   ├── crear_admin.py          # primer administrador
│   └── datos_demo.py           # una cuenta por rol para probar (solo local)
├── tests/                      # pytest contra PostgreSQL real
└── docs/
```

Regla de capas: **ruta → servicio → modelo**. La ruta solo recibe, llama al servicio y responde. Si mañana cambia una regla (p. ej. el bono de zona), se toca un solo archivo en `services/`.

## Roles

| Rol | Cómo se crea | Página de inicio |
|---|---|---|
| `comunidad` | Registro público (`POST /auth/registro`) | `comunidad/reportar` |
| `admin` | Script `crear_admin.py` o por otro admin | `admin/resumen` |
| `acopio` | Admin, ligado a una organización tipo acopio | `acopio/inicio` |
| `empresa` | Admin, ligado a un hotel/comercio | `empresa/resumen` |
| `transformadora` | Admin, ligado a una transformadora | `transformadora/resumen` |
| `alcaldia` | Admin, ligado a la alcaldía | `alcaldia/resumen` |

Seguridad del acceso:

- El registro público siempre crea `comunidad`, aunque el front mande otro rol.
- 5 intentos fallidos seguidos bloquean la cuenta 15 minutos (respuesta 429).
- Las cuentas que crea el admin tienen contraseña temporal: hasta cambiarla (`POST /auth/cambiar-password`) solo pueden usar `/auth/yo` y el cambio; el resto responde 403 con el encabezado `X-Accion-Requerida: cambiar-password`.
- Al cambiar o restablecer la contraseña, los tokens anteriores dejan de servir.
- Desactivar una organización desactiva a todos sus usuarios.

Las **personas recicladoras no son usuarios**: no tienen celular ni internet. Son registros (`recicladores`) que crea el operador del acopio y se identifican con el carnet QR.

## Modelo de datos

```mermaid
erDiagram
    barrios ||--o{ usuarios : "vive en"
    organizaciones ||--o{ usuarios : "pertenece"
    zonas ||--o{ reportes : ""
    usuarios ||--o{ reportes : "envía"
    vuelos_dron ||--o{ reportes : ""
    reportes ||--o{ reporte_fotos : ""
    reportes ||--o{ reporte_residuos : ""
    zonas ||--o{ zona_niveles : "historial"

    codigos_qr ||--o| recicladores : "carnet"
    grupos ||--o{ recicladores : "un grupo a la vez"
    codigos_qr ||--o{ salidas_saco : "saco"
    recicladores ||--o{ salidas_saco : ""
    salidas_saco ||--o| entregas : ""
    recicladores ||--o{ entregas : ""
    entregas ||--o{ entrega_lineas : "por material"

    entrega_lineas ||--o{ lote_lineas : "kg asignados"
    lotes ||--o{ lote_lineas : ""
    lotes ||--o{ lote_eventos : "historial QR"
    pedidos ||--o| lotes : ""
    organizaciones ||--o{ pedidos : "transformadora"

    organizaciones ||--o{ beneficios : "patrocina"
    beneficios ||--o{ beneficio_entregas : "canjes"
    organizaciones ||--o{ retos : ""
    retos ||--o{ reto_grupos : ""
    grupos ||--o{ reto_grupos : ""
    organizaciones ||--o{ publicaciones_material : "punto limpio"
```

Reglas que viven en la base (no se pueden saltar desde el código):

- Un reciclador no puede tener dos sacos activos, y un saco no puede salir dos veces (índices únicos parciales).
- Grado A solo si el origen es hotel o comercio; el operador sí puede bajar A → B.
- Un lote tiene un solo material y un solo grado (A y B nunca se mezclan).
- El subtotal de cada línea y el destino recomendado del lote son columnas calculadas.
- Rechazar un reporte o una línea de material exige motivo.
- Los códigos QR deben cumplir el formato `ID-REC-###` / `CTG-SAC-###`.

Vistas para los paneles: `v_zonas_publicas`, `v_inventario_disponible`, `v_saldo_reciclador`, `v_progreso_retos`, `v_reportes_usuario`.

## Estado de la API

Hecho y probado (45 pruebas):

| Pantalla del front | Endpoint |
|---|---|
| Registro (Comunidad) | `POST /api/v1/auth/registro` |
| Iniciar sesión | `POST /api/v1/auth/login` |
| Sesión actual | `GET /api/v1/auth/yo` |
| Selects (barrios, residuos, niveles…) | `GET /api/v1/catalogos/barrios`, `GET /api/v1/catalogos/opciones` |
| Mapa público / Cartelera | `GET /api/v1/zonas`, `GET /api/v1/zonas/{id}` |
| Comunidad · Reportar | `POST /api/v1/reportes` (multipart con foto) |
| Comunidad · Mis reportes | `GET /api/v1/reportes/mios` |
| Comunidad · Mi zona | `GET /api/v1/lugares/mi-zona` (GPS, lugar elegido o barrio de registro) |
| Admin · Reportes pendientes | `GET /admin/reportes/pendientes`, `POST /admin/reportes/{id}/validar`, `POST /admin/reportes/{id}/rechazar`, `GET /admin/reportes/conteo` |
| Admin · Imágenes de dron | `GET` / `POST /admin/vuelos` (multipart con varias fotos; crea un reporte pendiente de fuente dron) |
| Admin · Zonas | `POST /api/v1/zonas`, `PATCH /api/v1/zonas/{id}` |
| Admin · Códigos QR | `GET` / `POST /admin/codigos`, `PATCH /admin/codigos/{codigo}` |
| Admin · Precios por kg | `GET` / `PUT /api/v1/admin/precios` |
| Admin · Usuarios internos | `GET` / `POST /admin/usuarios`, `PATCH /admin/usuarios/{id}/activo`, `GET` / `POST /admin/organizaciones` |

Operación (versión 0.4, probada de punta a punta en `tests/test_operacion.py`):

| Módulo | Endpoints |
|---|---|
| Acopio | `GET /acopio/panel`, `GET /acopio/cartelera`, `POST /acopio/recicladores` (multipart), `PUT /acopio/recicladores/{carnet}/grupo`, `POST /acopio/recicladores/{carnet}/beneficios/{id}`, `POST /acopio/grupos`, `POST /acopio/grupos/{id}/retos/{reto_id}`, `POST /acopio/sacos/entregar`, `POST /acopio/entregas` (multipart: pago + bono de zona + beneficios + retos) |
| Lotes (acopio) | `POST /acopio/lotes`, `POST /acopio/pedidos/{id}/preparar`, `POST /acopio/lotes/{id}/despachar` |
| Empresa aliada | `GET /empresa/panel`, `POST /empresa/beneficios`, `POST /empresa/material` (multipart), `DELETE /empresa/material/{id}`, `POST /empresa/retos` |
| Transformadora | `GET /transformadora/panel`, `POST /transformadora/pedidos`, `POST /transformadora/lotes/{id}/reservar`, `POST /transformadora/pedidos/{id}/recibir` |
| Historial QR del lote | `GET /lotes/{codigo}` (público, sin sesión) |
| Alcaldía | `GET /alcaldia/panel` (solo lectura) |
| Comunidad · Beneficios | `GET /comunidad/beneficios`, `POST /comunidad/beneficios/{id}/canjear` |
| Carey (IA) | `POST /carey` (`{"consulta": "..."}`; vacío = mensaje proactivo) |

Cómo se conecta todo:

- Recibir material calcula el pago (precio por kg congelado + bono de zona nivel 4 y 5), devuelve el saco a la reserva, baja los kg estimados de la zona, deja el material en inventario y hace avanzar los beneficios de la persona y el reto de su grupo.
- El material que publica una empresa aparece en el acopio como punto limpio (Grado A); al recibirlo queda `recogido` con los kg verificados.
- Un lote sale del inventario (nunca mezcla material ni grado). Cada cambio de estado deja un evento: recolectado → verificado → publicado → reservado → vendido → entregado.
- Comunidad: cada reporte verificado es un punto; canjear un premio descuenta los reportes que pide.
- Carey usa Gemini con `GEMINI_API_KEY`. Sin llave, o si Gemini falla, responde con un resumen de los mismos datos reales.
- Los archivos SQL desde el 004 los aplica la API al arrancar (`app/core/migraciones.py`); deben poder correrse varias veces.

Pendiente: conectar en el front las pantallas de acopio, empresa, transformadora, alcaldía y Comunidad · Beneficios (hoy usan datos de ejemplo) y el widget de Carey.

## Centros de aprovechamiento y recicladores con cuenta (migración 005)

- **Validación del centro:** `POST /centros/inscripcion` lo crea `pendiente`. Hasta que el admin lo aprueba (`POST /admin/centros/{id}/decision`), solo puede usar `/acopio/centro`. RUT, Cámara de Comercio y cédula del representante son obligatorios.
- **Archivos privados:** documentos y certificados se guardan con `services/documentos.py` y solo se descargan por la API, según el rol.
- **Saco:** el QR guarda únicamente su código. `GET /acopio/sacos/{codigo}` dice de quién es, a dónde iba, por dónde pasó y qué trajo. Al recibirlo se puede corregir la zona donde de verdad se recolectó.
- **Lote:** nace `verificado`; al subir su certificado queda `publicado`. Un lote armado para un pedido no se despacha sin certificado.
- **Impacto:** `services/impacto_service.py` calcula pagos, kilos y CO₂ para el centro, el reciclador y las fichas públicas. Factores de reciclaje de WARM v15 (EPA); el plástico flexible no suma porque no tiene factor publicado.
- **Reciclador:** `POST /auth/registro-reciclador`. Si un centro ya lo registró, se exige cédula **y** carnet para unir la cuenta con su historial.
- **Tags (migración 006):** un carnet o saco se lee con su QR o con un tag NFC/RFID (`PUT /acopio/codigos/{codigo}/tag`). El tag solo aporta su número; el front lo cambia por el código.
- **Destinos:** el centro agrega lugares con `POST /acopio/destinos`. Son zonas sin nivel ni línea base, así que no pagan bono hasta que se valide un reporte.
- **Avisos del front:** `src/utils/avisos.js` muestra qué se está guardando y cómo terminó. Los paneles de acopio y reciclador se actualizan solos cada 20 segundos.
- **Precios y bonos por centro (migración 007):** `PUT /acopio/precios` y `PATCH /acopio/zonas/{id}`. Sin valor propio, vale el general del administrador. El nivel de una zona es de la ciudad: lo ven todos.
- **Beneficios por saco:** el mismo beneficio se entrega máximo una vez por saco recibido. Los kilos que sobran cuentan para el siguiente.
