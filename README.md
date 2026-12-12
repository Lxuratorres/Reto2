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
  data/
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
