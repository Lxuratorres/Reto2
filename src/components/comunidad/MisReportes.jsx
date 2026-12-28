import { useRef, useState } from 'react'
import { levels, statuses } from '../../data/comunidad'
import Icon from '../panel/Icon'
import { LevelDot, Title } from '../panel/Piezas'
import ZoneMap from '../panel/ZoneMap'
import { ago, Status } from './Piezas'

const filters = ['todos', ...Object.keys(statuses)]
const shortList = 6

const sentDate = (days) => {
  const d = new Date()
  d.setDate(d.getDate() - days)
  return d.toLocaleDateString('es-CO', { day: 'numeric', month: 'long' })
}

function Tracking({ report }) {
  // Cuántos pasos ya están cumplidos; el siguiente es el que está en curso
  const rejected = report.status === 'rechazado'
  const reached = { revision: 1, recoleccion: 2, limpio: 4, rechazado: 1 }[report.status]
  const steps = [
    ['Enviado', sentDate(report.days)],
    [
      rejected ? 'No verificado' : 'Verificado',
      rejected ? `Motivo: ${report.rejectReason}` : reached > 1 ? 'La foto es real' : 'El equipo revisa la foto',
    ],
    ['En recolección', ['', 'Se programa al verificar', 'Recogida programada', '', 'Recogido'][reached]],
    ['Limpio', reached > 3 ? 'Gracias por tu reporte' : 'Te avisamos cuando esté listo'],
  ]
  return (
    <ol className="com-tracking">
      {steps.map(([name, detail], i) => {
        const state = i < reached ? 'done' : i === reached ? 'now' : 'next'
        return (
          <li key={name} className={state} aria-current={state === 'now' ? 'step' : undefined}>
            <i aria-hidden="true">{state === 'done' && <Icon name="check" size={12} />}</i>
            <b>{name}</b>
            <span>{detail}</span>
          </li>
        )
      })}
    </ol>
  )
}

export default function MisReportes({ reports, justSent }) {
  const [filter, setFilter] = useState('todos')
  const [selectedId, setSelectedId] = useState(reports[0]?.id)
  const [all, setAll] = useState(false)
  const detailRef = useRef(null)

  const found = reports.filter((r) => filter === 'todos' || r.status === filter)
  const shown = all ? found : found.slice(0, shortList)
  const selected = found.find((r) => r.id === selectedId) ?? found[0]

  const choose = (id) => {
    setSelectedId(id)
    // En celular y tablet el detalle queda debajo de la lista
    if (window.matchMedia('(max-width: 1199px)').matches) {
      detailRef.current?.scrollIntoView({ block: 'start' })
    }
  }

  return (
    <>
      <Title text="Elige uno para ver en qué va.">Mis reportes</Title>

      {justSent && (
        <p className="com-sent" role="status">
          <Icon name="check" size={18} />
          Reporte enviado. El equipo de Heroica Verde lo revisará pronto.
        </p>
      )}

      {reports.length === 0 && (
        <div className="com-card ges-empty">
          <Icon name="camera" size={32} />
          <h2>Todavía no has enviado reportes</h2>
          <p className="com-help">
            Cuando veas basura acumulada, <a href="#comunidad/reportar">repórtala aquí</a>.
          </p>
        </div>
      )}

      {reports.length > 0 && (
        <>
          <div className="com-filters" role="group" aria-label="Filtrar por estado">
            {filters.map((f) => (
              <button key={f} type="button" aria-pressed={filter === f} onClick={() => setFilter(f)}>
                {f === 'todos' ? 'Todos' : statuses[f].filter} ·{' '}
                {f === 'todos' ? reports.length : reports.filter((r) => r.status === f).length}
              </button>
            ))}
          </div>

          <div className="com-reports">
            <div className="com-card com-list">
              <ul>
                {shown.map((r) => (
                  <li key={r.id}>
                    <button type="button" aria-pressed={selected.id === r.id} onClick={() => choose(r.id)}>
                      <LevelDot level={r.level} />
                      <span>
                        <b>{r.zone}</b>
                        <small>
                          Nivel {r.level} · {ago(r.days)}
                        </small>
                      </span>
                      <Status status={r.status} />
                    </button>
                  </li>
                ))}
              </ul>
              {found.length > shortList && (
                <button type="button" className="com-link" onClick={() => setAll(!all)}>
                  {all ? 'Ver menos' : `Ver los ${found.length} reportes`}
                </button>
              )}
            </div>

            {selected && (
              <section className="com-card com-detail" ref={detailRef} aria-label={`Reporte de ${selected.zone}`}>
                {selected.photo ? (
                  <img src={selected.photo} alt={`Foto del reporte en ${selected.zone}`} />
                ) : (
                  <ZoneMap zone={selected.zone} />
                )}
                <div className="com-detail-head">
                  <LevelDot level={selected.level} />
                  <div>
                    <h2>{selected.zone}</h2>
                    <p>
                      {[
                        `Nivel ${selected.level}, ${levels[selected.level - 1].label.toLowerCase()}`,
                        ...selected.waste,
                      ].join(' · ')}
                    </p>
                    {selected.reference && <p>Referencia: {selected.reference}</p>}
                  </div>
                  <Status status={selected.status} />
                </div>
                <Tracking report={selected} />
              </section>
            )}
          </div>
        </>
      )}
    </>
  )
}
