import { useState, useEffect, useRef, useMemo } from 'react'
import { zoneCategories, zonePoints } from '../data/mapPoints'
import {
  canvasBox,
  designView,
  illustratedPoints,
  illustratedSvg,
  mapLabels,
  narrowView,
} from '../data/illustratedMap'
import './MapSection.css'

// El dibujo mide "y" hacia abajo y Leaflet hacia arriba
const toLatLng = (x, y) => [-y, x]
const toBounds = ([x, y, w, h]) => [toLatLng(x, y + h), toLatLng(x + w, y)]

export default function MapSection() {
  const [active, setActive] = useState(() => new Set(zoneCategories.map((c) => c.id)))
  const containerRef = useRef(null)
  const cardRef = useRef(null)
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
          crs: L.CRS.Simple,
          minZoom: -2,
          maxZoom: 4,
          zoomSnap: 0,
          zoomDelta: 0.5,
          maxBounds: toBounds(canvasBox),
          maxBoundsViscosity: 1,
          preferCanvas: true,
          // La rueda y el dedo bajan la página; el zoom va con los botones + y -
          scrollWheelZoom: false,
          dragging: !L.Browser.mobile,
        })
        map.attributionControl.setPrefix(false)
        map.attributionControl.addAttribution('Mapa ilustrativo · Heroica Verde')

        // Encuadre del diseño; se recalcula si cambia el tamaño de la ventana
        const fit = () => {
          map.setMinZoom(-2)
          const view = map.getSize().x < 500 ? narrowView : designView
          map.fitBounds(toBounds(view), { animate: false })
          map.setMinZoom(map.getZoom() - 0.5)
        }
        fit()
        map.on('resize', fit)

        const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
        svg.setAttribute('viewBox', canvasBox.join(' '))
        svg.innerHTML = illustratedSvg
        L.svgOverlay(svg, toBounds(canvasBox)).addTo(map)

        // Nombres: encima del dibujo y debajo de los puntos
        map.createPane('labels').style.zIndex = 450
        map.getPane('labels').style.pointerEvents = 'none'
        map.createPane('points').style.zIndex = 460
        mapLabels.forEach(({ text, at, water }) => {
          L.marker(toLatLng(...at), {
            pane: 'labels',
            interactive: false,
            keyboard: false,
            icon: L.divIcon({
              className: `map-label${water ? ' map-label--water' : ''}`,
              html: `<span>${text}</span>`,
              iconSize: [0, 0],
            }),
          }).addTo(map)
        })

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
    illustratedPoints
      .filter((p) => active.has(p.type))
      .forEach(({ x, y, type, zone }) => {
        L.circleMarker(toLatLng(x, y), {
          pane: 'points',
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

  // Abre la tarjeta del mapa en pantalla completa (Esc o el mismo botón para salir)
  const toggleFullscreen = () => {
    if (document.fullscreenElement) document.exitFullscreen()
    else cardRef.current?.requestFullscreen?.()
  }

  // En pantalla completa no hay página que bajar: rueda y dedo mueven el mapa
  useEffect(() => {
    const onChange = () => {
      const map = mapRef.current
      if (!map) return
      const full = document.fullscreenElement === cardRef.current
      map.scrollWheelZoom[full ? 'enable' : 'disable']()
      if (LRef.current.Browser.mobile) map.dragging[full ? 'enable' : 'disable']()
    }
    document.addEventListener('fullscreenchange', onChange)
    return () => document.removeEventListener('fullscreenchange', onChange)
  }, [])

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
          <strong>{zonePoints.length}</strong>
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
        <div className="map-card" ref={cardRef}>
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
              <small>Mapa ilustrativo · Datos de ejemplo</small>
              <button type="button" onClick={toggleFullscreen}>
                Ver mapa completo ↗
              </button>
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
