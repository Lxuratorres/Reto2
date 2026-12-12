# Heroica Verde — React

Landing page de Heroica Verde convertida a React con Vite.

## Mejoras respecto al HTML original

- **React + componentes** separados y reutilizables
- **Tipografía mejorada**: Outfit (UI) + Fraunces (titulares)
- **Pantalla completa**: hero a 100vh, sin padding del body
- **Navbar fija** en la parte superior que se solidifica al hacer scroll
- Mapa interactivo con Leaflet (puntos por tipo de residuo)
- Estructura limpia y mantenible

## Estructura

```
src/
  components/
    Landing.jsx         # Scroll de la página y aparición de las secciones
    Navbar.jsx          # Barra fija superior
    Hero.jsx            # Sección principal a pantalla completa
    VideoSection.jsx    # Cómo funciona
    MapSection.jsx      # Mapa de zonas
    RewardsSection.jsx  # Premios
    StepsSection.jsx    # Cómo participar en 4 pasos
    NewsSection.jsx     # Cifras y noticias
    Footer.jsx          # Pie de página
    AuthPage.jsx        # Iniciar sesión (#login) y crear cuenta (#registro)
    panel/              # Lo que comparten las vistas después del login
      Panel.jsx         # Menú, usuario y marco de la pantalla
      Piezas.jsx, Icon.jsx, ZoneMap.jsx
      session.js        # Sesión de demostración, sin seguridad real
      Gestion.jsx       # Datos, avisos y deshacer de administración y empresa
    comunidad/          # Vista de comunidad (#comunidad/reportar)
      Comunidad.jsx     # Reporte en curso y lista de reportes
      Reportar.jsx      # Foto, lugar y nivel (#comunidad/reportar)
      MisReportes.jsx   # Lista y seguimiento (#comunidad/reportes)
      MiZona.jsx        # Mapa y cifras del barrio (#comunidad/zona)
      Beneficios.jsx    # Aporte y premios (#comunidad/beneficios)
    admin/              # Panel del equipo (#admin/resumen), se entra con admin@heroicaverde.com
      Admin.jsx         # Lista de pantallas
      Resumen.jsx, Pendientes.jsx, Dron.jsx, Zonas.jsx, Codigos.jsx, Precios.jsx
      qr.js             # Generador de códigos QR
    empresa/            # Panel de empresa aliada (#empresa/resumen)
      Empresa.jsx       # Lista de pantallas
      Resumen.jsx, Beneficios.jsx, Material.jsx, Retos.jsx
  data/
    admin.js            # Datos de ejemplo y cambios del panel de administración
    empresa.js          # Datos de ejemplo de empresa aliada
    cuentas.js          # Cuentas de demostración que pueden iniciar sesión
    comunidad.js        # Niveles, reportes y cifras de ejemplo de comunidad
    news.js             # Cifras, noticias y sus fuentes
    mapPoints.js        # Puntos y categorías de residuos
    illustratedMap.js   # Dibujo del mapa y ubicación de las zonas
  App.jsx
  index.css             # Variables y tipografía global
public/                 # Imágenes (playa, botellas, mapa, premios)
```

## Cómo correr

```bash
npm install
npm run dev
```

Abre http://localhost:5173

```bash
npm run build   # producción
npm run preview # previsualizar build
```

## Notas

- Las cifras y puntos del mapa son ilustrativos.
- El mapa es una ilustración SVG mostrada con Leaflet.
