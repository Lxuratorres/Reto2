import { useEffect, useRef } from 'react'

// Mapa real (OpenStreetMap) con un punto en la ubicación de la persona
export default function UbicacionMapa({ lat, lng, label }) {
  const ref = useRef(null)

  useEffect(() => {
    let map
    let cancelled = false
    ;(async () => {
      const L = (await import('leaflet')).default
      await import('leaflet/dist/leaflet.css')
      if (cancelled || !ref.current) return
      map = L.map(ref.current, { scrollWheelZoom: false }).setView([lat, lng], 15)
      L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 19,
        attribution: '&copy; OpenStreetMap',
      }).addTo(map)
      L.circleMarker([lat, lng], { radius: 10, color: '#fff', weight: 3, fillColor: '#447a36', fillOpacity: 1 })
        .addTo(map)
        .bindTooltip(label, { permanent: true, direction: 'top', offset: [0, -10] })
    })()
    return () => {
      cancelled = true
      map?.remove()
    }
  }, [lat, lng, label])

  return <div ref={ref} className="com-map com-map--real" role="img" aria-label={`Mapa: ${label}`} />
}
