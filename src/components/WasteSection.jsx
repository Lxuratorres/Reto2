import { useState, useEffect, useRef } from 'react'
import { wastePoints, mapBounds, wasteMapCenter } from '../data/zones'
import './WasteSection.css'

const filters = [
  { id: 'todos', label: 'Todos' },
  { id: 'pet', label: 'Botellas PET' },
  { id: 'rigido', label: 'Plástico rígido' },
  { id: 'empaques', label: 'Bolsas y empaques' },
]

export default function WasteSection() {
  const [filter, setFilter] = useState('todos')
  const mapRef = useRef(null)
  const markersRef = useRef(null)
  const containerRef = useRef(null)
  const LRef = useRef(null)

  const visible = wastePoints.filter(
    (p) => filter === 'todos' || p.type === filter
  )

  useEffect(() => {
    let cancelled = false

    async function init() {
      if (!containerRef.current || mapRef.current) return
      try {
        const L = (await import('leaflet')).default
        await import('leaflet/dist/leaflet.css')
        LRef.current = L

        if (cancelled || !containerRef.current) return

        const map = L.map(containerRef.current, {
          zoomControl: false,
          scrollWheelZoom: false,
          dragging: false,
          doubleClickZoom: false,
          keyboard: false,
          touchZoom: false,
        }).setView(wasteMapCenter, 12)

        L.imageOverlay('/mapa-base.png', mapBounds, {
          attribution:
            'Tiles © Esri, HERE, Garmin, USGS, © OpenStreetMap contributors',
        }).addTo(map)

        markersRef.current = L.layerGroup().addTo(map)
        mapRef.current = map
      } catch (err) {
        console.warn('No se pudo cargar el mapa de residuos:', err)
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
    const markers = markersRef.current
    if (!L || !markers) return

    markers.clearLayers()
    visible.forEach((point) => {
      L.circleMarker(point.coords, {
        radius: 9,
        color: '#ffffff',
        weight: 2,
        fillColor: point.color,
        fillOpacity: 1,
      })
        .bindPopup(
          `<strong>${point.zone}</strong><br>${point.label} · Ejemplo`
        )
        .addTo(markers)
    })
  }, [visible])

  return (
    <section
      className="waste-section"
      id="residuos"
      aria-labelledby="waste-title"
    >
      <div className="waste-heading">
        <div>
          <div className="eyebrow dark">Cartagena · Puntos de ejemplo</div>
          <h2 id="waste-title">
            El plástico tiene
            <br />
            un lugar en el mapa.
          </h2>
        </div>
        <p>
          Explora dónde podrían encontrarse diferentes residuos y descubre qué
          materiales necesitan una nueva oportunidad.
        </p>
      </div>

      <div className="waste-panel">
        <div className="waste-map-wrap">
          <div className="map-caption">Mapa de residuos · Ilustrativo</div>
          <div
            ref={containerRef}
            id="waste-map"
            className="waste-map"
            aria-label="Mapa ilustrativo de puntos de residuos en Cartagena; los puntos también aparecen en la lista contigua"
          />
        </div>

        <div className="waste-side">
          <h3>Explora por residuo</h3>
          <p>
            Selecciona una categoría para ver los puntos de ejemplo en el mapa.
          </p>

          <div
            className="waste-filters"
            role="group"
            aria-label="Filtrar puntos por tipo de residuo"
          >
            {filters.map((f) => (
              <button
                key={f.id}
                type="button"
                className="waste-filter"
                aria-pressed={filter === f.id}
                onClick={() => setFilter(f.id)}
              >
                {f.label}
              </button>
            ))}
          </div>

          <p className="waste-summary" aria-live="polite">
            {visible.length}{' '}
            {visible.length === 1 ? 'punto' : 'puntos'} de ejemplo
          </p>

          <ul className="waste-list">
            {visible.map((point) => (
              <li key={`${point.zone}-${point.type}`}>
                <i
                  style={{ '--point-color': point.color }}
                  aria-hidden="true"
                />
                <span>
                  <strong>{point.zone}</strong>
                  <small>{point.label}</small>
                </span>
              </li>
            ))}
          </ul>
        </div>
      </div>

      <p className="waste-note">
        Puntos y categorías simulados para mostrar el diseño; no indican
        ubicaciones reales de residuos.
      </p>
    </section>
  )
}
