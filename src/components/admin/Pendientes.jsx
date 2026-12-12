import { useState } from 'react'
import { mapCenters, rejectReasons, reviewReport, sources } from '../../data/admin'
import { levels } from '../../data/comunidad'
import Icon from '../panel/Icon'
import { LevelDot } from '../panel/Piezas'
import ZoneMap from '../panel/ZoneMap'

function Report({ report, onReview }) {
  const [rejecting, setRejecting] = useState(false)
  const { id, zone, level, date, source, photos } = report
  return (
    <li className="com-card ges-report">
      {photos?.length ? (
        <img src={photos[0]} alt={`Imagen de dron de ${zone}`} />
      ) : (
        <ZoneMap zone={zone} center={mapCenters[zone]} />
      )}
      <div className="com-detail-head">
        <LevelDot level={level} />
        <div>
          <h2>{zone}</h2>
          <p>
            Nivel {level}, {levels[level - 1].label.toLowerCase()} · {date}
          </p>
        </div>
        <span className="com-status">
          {sources[source]} · {id}
        </span>
      </div>

      {rejecting ? (
        <div className="ges-reasons" role="group" aria-label={`Motivo para rechazar ${id}`}>
          <p>¿Por qué lo rechazas?</p>
          {rejectReasons.map((reason) => (
            <button key={reason} type="button" className="ges-btn ges-btn--line" onClick={() => onReview(false, reason)}>
              {reason}
            </button>
          ))}
          <button type="button" className="com-link" onClick={() => setRejecting(false)}>
            Cancelar
          </button>
        </div>
      ) : (
        <div className="ges-actions">
          <button type="button" className="ges-btn" aria-label={`Validar ${id}`} onClick={() => onReview(true)}>
            <Icon name="check" size={18} /> Validar
          </button>
          <button
            type="button"
            className="ges-btn ges-btn--line"
            aria-label={`Rechazar ${id}`}
            onClick={() => setRejecting(true)}
          >
            <Icon name="close" size={18} /> Rechazar
          </button>
        </div>
      )}
    </li>
  )
}

export default function Pendientes({ data, save }) {
  const { pending, reviewed } = data

  const review = (report) => (ok, reason) =>
    save(
      reviewReport(data, report.id, ok),
      ok ? `${report.id} validado.` : `${report.id} rechazado: ${reason.toLowerCase()}.`,
      true,
    )

  return (
    <>
      {pending.length ? (
        <ul className="ges-reports">
          {pending.map((r) => (
            <Report key={r.id} report={r} onReview={review(r)} />
          ))}
        </ul>
      ) : (
        <div className="com-card ges-empty">
          <Icon name="check" size={32} />
          <h2>No queda nada por revisar</h2>
          <p className="com-help">Los reportes nuevos aparecerán aquí.</p>
        </div>
      )}

      <section className="com-card ges-table-card">
        <h2>Historial por fuente</h2>
        <table className="ges-table">
          <thead>
            <tr>
              <th scope="col">Fuente</th>
              <th scope="col">Pendientes</th>
              <th scope="col">Validados</th>
              <th scope="col">Rechazados</th>
            </tr>
          </thead>
          <tbody>
            {Object.entries(reviewed).map(([id, r]) => (
              <tr key={id}>
                <th scope="row">{sources[id]}</th>
                <td data-label="Pendientes">{pending.filter((p) => p.source === id).length}</td>
                <td data-label="Validados">{r.ok}</td>
                <td data-label="Rechazados">{r.rejected}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </>
  )
}
