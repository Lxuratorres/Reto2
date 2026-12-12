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

Hecho y probado (26 pruebas):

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

Siguiente (las tablas ya existen; falta el servicio y la ruta):

2. **Acopio**: registrar reciclador, entregar saco, recibir material (cálculo de pago + bono de zona + avance de beneficio y reto), grupos.
3. **Acopio / Marketplace**: armar lote, publicar, pedidos, reservar, confirmar recepción, historial QR público del lote.
4. **Empresa aliada**: crear beneficio, publicar material listo, crear reto colectivo, resumen.
5. **Alcaldía**: indicadores de solo lectura (salen de las vistas).
