import { useState, useEffect, useRef, useMemo } from 'react'
import { mapBounds } from '../data/zones'
import { zoneCategories, zonePoints } from '../data/mapPoints'
import './MapSection.css'

// Zona urbana de Cartagena que se muestra al abrir el mapa
const cityView = [
  [10.319, -75.571],
  [10.49, -75.439],
]

export default function MapSection() {
  const [active, setActive] = useState(() => new Set(zoneCategories.map((c) => c.id)))
  const containerRef = useRef(null)
  const mapRef = useRef(null)
  const layerRef = useRef(null)
  const LRef = useRef(null)
  const [ready, setReady] = useState(false)

  const counts = useMemo(() => {
    const c = {}
    zonePoints.forEach((p) => {
      c[p[2]] = (c[p[2]] || 0) + 1
    })
    return c
  }, [])

  const visible = zonePoints.filter((p) => active.has(p[2]))

  useEffect(() => {
    let cancelled = false

    async function init() {
      if (!containerRef.current || mapRef.current) return
      try {
        const L = (await import('leaflet')).default
        await import('leaflet/dist/leaflet.css')
        if (cancelled || !containerRef.current) return
        LRef.current = L

        // Mapa interactivo: se puede arrastrar y hacer zoom
        const map = L.map(containerRef.current, {
          zoomControl: true,
          dragging: true,
          scrollWheelZoom: true,
          doubleClickZoom: true,
          touchZoom: true,
          zoomSnap: 0.25,
          maxZoom: 18,
          maxBounds: mapBounds,
          maxBoundsViscosity: 1,
          preferCanvas: true,
        })

        // Mapa de teselas: carga más detalle en cada nivel de zoom (no se ve borroso)
        L.tileLayer(
          'https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}',
          {
            attribution: 'Tiles &copy; Esri, HERE, Garmin, USGS, &copy; OpenStreetMap contributors',
            maxZoom: 19,
          },
        ).addTo(map)

        map.fitBounds(cityView)
        map.setMinZoom(map.getZoom() - 1)

        layerRef.current = L.layerGroup().addTo(map)
        mapRef.current = map
        setReady(true)
      } catch (err) {
        console.warn('No se pudo cargar el mapa de zonas:', err)
      }
    }

    init()

    return () => {
      cancelled = true
      if (mapRef.current) {
        mapRef.current.remove()
        mapRef.current = null
      }
    }
  }, [])

  useEffect(() => {
    const L = LRef.current
    const layer = layerRef.current
    if (!ready || !L || !layer) return

    const colors = Object.fromEntries(zoneCategories.map((c) => [c.id, c]))
    layer.clearLayers()
    zonePoints
      .filter((p) => active.has(p[2]))
      .forEach(([lat, lng, type, zone]) => {
        L.circleMarker([lat, lng], {
          radius: 5,
          color: '#ffffff',
          weight: 1.5,
          fillColor: colors[type].color,
          fillOpacity: 1,
        })
          .bindPopup(`<strong>${zone}</strong><br>${colors[type].label}`)
          .addTo(layer)
      })
  }, [active, ready])

  const toggle = (id) => {
    setActive((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  return (
    <section className="map-section" id="mapa" aria-labelledby="map-title">
      {/* Información */}
      <div className="map-intro">
        <div className="eyebrow map-eyebrow">Mapa de zonas</div>
        <h2 id="map-title">¿Dónde está el plástico?</h2>
        <p>
          Cada punto es una foto. Cada foto, un kilo que vuelve a la industria.
        </p>

        <ol className="steps">
          <li>
            <span className="num">1</span>
            <div>
              <strong>Foto en el punto</strong>
              <small>El reciclador la toma y el GPS guarda la ubicación.</small>
            </div>
          </li>
          <li>
            <span className="num">2</span>
            <div>
              <strong>Verificación</strong>
              <small>El equipo confirma que la foto es real.</small>
            </div>
          </li>
          <li>
            <span className="num">3</span>
            <div>
              <strong>Mapa al día</strong>
              <small>El punto se publica y el kilo queda trazado.</small>
            </div>
          </li>
        </ol>

        <div className="map-total">
          <strong>392</strong>
          <span>
            puntos mapeados
            <br />
            por la comunidad
          </span>
        </div>

        <div className="pills">
          <span className="pill">GPS al registrar</span>
          <span className="pill">Verificado antes de publicar</span>
        </div>
      </div>

      {/* Mapa */}
      <div className="map-stage">
        <div className="map-card">
          <div className="map-card-head">
            <i aria-hidden="true" />
            Cartagena · {zonePoints.length} puntos geolocalizados y verificados
          </div>

          <div className="map-card-body">
            <div
              ref={containerRef}
              className="zone-map"
              aria-label="Mapa interactivo de Cartagena con puntos de residuos por categoría"
            />

            <div className="map-filter" role="group" aria-label="Filtrar por residuo">
              <div className="map-filter-head">
                <span>Filtrar por residuo</span>
                <small>{visible.length} visibles</small>
              </div>
              <ul>
                {zoneCategories.map((c) => (
                  <li key={c.id}>
                    <label>
                      <i style={{ background: c.color }} aria-hidden="true" />
                      <span>
                        {c.label}
                        <small>{counts[c.id] || 0} ubicaciones</small>
                      </span>
                      <input
                        type="checkbox"
                        checked={active.has(c.id)}
                        onChange={() => toggle(c.id)}
                      />
                      <b className="check" aria-hidden="true" />
                    </label>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <div className="map-card-foot">
            <div>
              <small>Mapa ilustrativo</small>
              <a href="#residuos">Ver mapa completo →</a>
            </div>
            <div className="map-card-count">
              <strong>{visible.length}</strong>
              <span>
                puntos
                <br />
                visibles
              </span>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
