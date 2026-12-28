import { useEffect, useState } from 'react'
import { mapCenters } from '../../data/admin'
import { zoneNames } from '../../data/comunidad'
import { Kpi, Title } from '../panel/Piezas'
import ZoneMap from '../panel/ZoneMap'
import { CleanProgress } from './Piezas'
import UbicacionMapa from './UbicacionMapa'

const ESPERA_GPS_MS = 12000

const origenTexto = {
  gps: 'Detectada con tu GPS.',
  registro: 'Según el barrio con el que te registraste. Usa tu GPS para ver dónde estás.',
  lista: 'Elegida en la lista.',
}

// zone: resumen que trae Comunidad del backend; onLoad(opciones) pide otro lugar
export default function MiZona({ zone, loading, error, onLoad }) {
  const [gps, setGps] = useState({ loading: false, message: '' })

  const locate = () => {
    if (!navigator.geolocation) {
      setGps({ loading: false, message: 'Tu navegador no da la ubicación. Elige el barrio en la lista.' })
      return
    }
    setGps({ loading: true, message: '' })
    // Si el navegador nunca responde (permiso sin contestar, GPS apagado) no se queda cargando
    let listo = false
    const fallar = (texto) => {
      if (listo) return
      listo = true
      setGps({ loading: false, message: texto })
    }
    const reloj = setTimeout(
      () => fallar('El GPS no respondió. Revisa que esté encendido y el permiso, o elige el barrio en la lista.'),
      ESPERA_GPS_MS,
    )
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        if (listo) return
        listo = true
        clearTimeout(reloj)
        setGps({ loading: false, message: '' })
        onLoad({ lat: coords.latitude, lng: coords.longitude })
      },
      () => {
        clearTimeout(reloj)
        fallar('No pudimos leer tu ubicación. Revisa el permiso o elige el barrio en la lista.')
      },
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 60000 },
    )
  }

  // Al abrir Mi zona se pide la ubicación de una vez (el navegador pregunta el permiso)
  useEffect(() => {
    if (zone?.origen !== 'gps') locate()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const message = gps.message || error
  return (
    <>
      <Title text="Lo que tu comunidad ha reportado en los últimos 30 días.">
        {zone ? `Así va ${zone.nombre}` : 'Mi zona'}
      </Title>

      <div className="com-place com-zone-picker">
        <button type="button" className="com-link" onClick={locate} disabled={gps.loading || loading}>
          {gps.loading ? 'Buscando…' : 'Usar mi GPS'}
        </button>
        <label className="com-field">
          <span>O elige otro barrio o zona</span>
          <select value="" onChange={(e) => onLoad({ lugar: e.target.value })}>
            <option value="" disabled>
              Elige el barrio
            </option>
            {zoneNames.map((z) => (
              <option key={z}>{z}</option>
            ))}
          </select>
        </label>
        <p className={message ? 'com-error' : 'com-help'} role="status">
          {message ||
            (loading
              ? 'Cargando…'
              : zone?.tipo === 'fuera'
                ? `Aquí todavía no hay zonas registradas. La más cercana es ${zone.cercana}, a ${zone.distancia_km} km.`
                : zone && origenTexto[zone.origen])}
        </p>
      </div>

      {zone && (
        <div className="com-zone">
          {zone.origen === 'gps' && zone.latitud != null ? (
            <UbicacionMapa lat={zone.latitud} lng={zone.longitud} label="Estás aquí" />
          ) : (
            <ZoneMap zone={zone.nombre} center={mapCenters[zone.nombre]} />
          )}
          {zone.tipo !== 'fuera' && (
            <div className="com-zone-side">
              <div className="com-kpis">
                <Kpi value={zone.activos} name="puntos activos" detail={`${zone.criticos} son críticos`} />
                <Kpi value={zone.vecinos} name="vecinos reportando" detail="en 30 días" />
                <Kpi value={zone.nivel_promedio ?? '—'} name="nivel promedio" detail="de 5" />
                <Kpi
                  value={zone.respuesta_dias == null ? '—' : `${zone.respuesta_dias} días`}
                  name="tiempo de respuesta"
                  detail="del reporte a la revisión"
                />
              </div>
              <section className="com-card com-zone-card">
                <CleanProgress cleaned={zone.limpios} total={zone.total} />
              </section>
            </div>
          )}
        </div>
      )}
    </>
  )
}
