# Heroica Verde — React

Landing page de Heroica Verde convertida a React con Vite.

## Mejoras respecto al HTML original

- **React + componentes** separados y reutilizables
- **Tipografía mejorada**: Outfit (UI) + Fraunces (titulares)
- **Pantalla completa**: hero a 100vh, sin padding del body
- **Navbar fija** en la parte superior que se solidifica al hacer scroll
- Mapas interactivos con Leaflet (actividad por zona y puntos de residuos)
- Estructura limpia y mantenible

## Estructura

```
src/
  components/
    Navbar.jsx          # Barra fija superior
    Hero.jsx            # Sección principal a pantalla completa
    VideoSection.jsx    # Cómo funciona
    MapSection.jsx      # Mapa de zonas
    InsightsSection.jsx # Impacto / actividad por zona
    WasteSection.jsx    # Filtros de residuos + mapa
    RewardsSection.jsx  # Premios
    FooterNote.jsx
  data/
    zones.js            # Datos de zonas y puntos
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
- Los mapas usan `mapa-base.png` como overlay de imagen con Leaflet.
