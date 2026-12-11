import { useEffect, useRef } from 'react'
import { zones, mapBounds, mapCenter } from '../data/zones'
import './InsightsSection.css'

export default function InsightsSection() {
  const mapRef = useRef(null)
  const containerRef = useRef(null)

  useEffect(() => {
    let map
    let cancelled = false

    async function init() {
      if (!containerRef.current || mapRef.current) return
      try {
        const L = (await import('leaflet')).default
        await import('leaflet/dist/leaflet.css')

        if (cancelled || !containerRef.current) return

        map = L.map(containerRef.current, {
          zoomControl: false,
          scrollWheelZoom: false,
          dragging: false,
          doubleClickZoom: false,
          keyboard: false,
          touchZoom: false,
          attributionControl: true,
        }).setView(mapCenter, 12)

        L.imageOverlay('/mapa-base.png', mapBounds, {
          attribution:
            'Tiles © Esri, HERE, Garmin, USGS, © OpenStreetMap contributors',
        }).addTo(map)

        zones.forEach((zone) => {
          L.circle(zone.point, {
            radius: 250 + zone.value * 4,
            color: zone.color,
            weight: 2,
            opacity: 0.8,
            fillColor: zone.color,
            fillOpacity: 0.48,
          })
            .addTo(map)
            .bindPopup(
              `<strong>${zone.name}</strong><br>Índice ilustrativo: ${zone.value}/100`
            )
        })

        mapRef.current = map
      } catch (err) {
        console.warn('No se pudo cargar el mapa de actividad:', err)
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

  return (
    <section className="insights" id="impacto" aria-labelledby="insights-title">
      <div className="insights-heading">
        <div>
          <div className="eyebrow dark">Cartagena en datos</div>
          <h2 id="insights-title">
            Cada zona cuenta.
            <br />
            Cada acción también.
          </h2>
        </div>
        <p>
          Una mirada a la actividad de reciclaje por zonas para identificar dónde
          se concentra el esfuerzo colectivo.
        </p>
      </div>

      <div className="insights-panel">
        <div className="insights-map-wrap">
          <div className="map-caption">Actividad por zona · Ejemplo</div>
          <div
            ref={containerRef}
            id="activity-map"
            className="insights-map"
            aria-label="Mapa ilustrativo de actividad de reciclaje en Cartagena. Los valores también aparecen en la lista de zonas."
          />
        </div>

        <div className="insights-data">
          <h3>Actividad por zona</h3>
          <p>
            Índice relativo de ejemplo, de 0 a 100. Un tono más profundo
            representa mayor actividad registrada.
          </p>

          <ul className="zone-list">
            {zones.map((zone) => (
              <li key={zone.name}>
                <div className="zone-title">
                  <span>{zone.name}</span>
                  <span>
                    {zone.value} / 100
                  </span>
                </div>
                <div className="zone-track">
                  <i
                    style={{
                      '--zone-width': `${zone.value}%`,
                      '--zone-color': zone.color,
                    }}
                  />
                </div>
              </li>
            ))}
          </ul>

          <div className="insights-key">
            <strong>Intensidad de actividad</strong>
            <div className="key-row">
              <span>
                <i style={{ '--key-color': '#e3bd45' }} />
                Baja
              </span>
              <span>
                <i style={{ '--key-color': '#528844' }} />
                Media
              </span>
              <span>
                <i style={{ '--key-color': '#285c3c' }} />
                Alta
              </span>
            </div>
          </div>
        </div>
      </div>

      <p className="insights-note">
        Datos e índice simulados para ilustrar el diseño; no representan
        mediciones reales ni cantidad de basura.
      </p>
    </section>
  )
}
