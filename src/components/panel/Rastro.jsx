import { dateTime, kilos, pesos } from '../../data/formato'

export const trackNames = {
  recolectando: 'Recolectando',
  lleno: 'Saco lleno',
  en_camino: 'En camino al centro',
  novedad: 'Novedad',
}

// Un viaje del saco: sale, pasa por puntos y vuelve al centro
export default function Rastro({ trip }) {
  return (
    <ol className="cen-track">
      <li>
        <b>Salió del centro hacia {trip.destino}</b>
        <small className="cen-muted">{dateTime(trip.entregado_en)}</small>
      </li>
      {trip.rastreos.map((r, i) => (
        <li key={i}>
          <b>
            {trackNames[r.estado]}
            {r.zona && ` en ${r.zona}`}
          </b>
          {r.nota && <span>{r.nota}</span>}
          <small className="cen-muted">
            {dateTime(r.fecha)}
            {r.latitud && (
              <>
                {' · '}
                <a
                  className="com-link"
                  href={`https://www.openstreetmap.org/?mlat=${r.latitud}&mlon=${r.longitud}#map=17/${r.latitud}/${r.longitud}`}
                  target="_blank"
                  rel="noreferrer"
                >
                  Ver en el mapa
                </a>
              </>
            )}
          </small>
        </li>
      ))}
      {trip.recibido && (
        <li>
          <b>Recibido en el centro: {kilos(trip.recibido.kg)} aceptados</b>
          <span>
            {trip.recibido.lugar && `Recolectado en ${trip.recibido.lugar}. `}
            {trip.recibido.kg_rechazados > 0 && `Rechazado: ${kilos(trip.recibido.kg_rechazados)}. `}
            Se pagaron {pesos(trip.recibido.pagado)}.
          </span>
          <small className="cen-muted">
            {dateTime(trip.recibido.fecha)} · {trip.recibido.codigo}
          </small>
        </li>
      )}
    </ol>
  )
}
