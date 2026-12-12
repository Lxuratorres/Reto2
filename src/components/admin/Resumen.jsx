import { sources } from '../../data/admin'
import Icon from '../panel/Icon'
import { Kpi, LevelDot } from '../panel/Piezas'

const kilos = (n) => `${n.toLocaleString('es-CO')} kg`

export default function Resumen({ data }) {
  const { reviewed, pending, zones, flights } = data
  const rows = Object.entries(reviewed).map(([id, r]) => ({ id, ...r, total: r.ok + r.rejected }))
  const total = rows.reduce((sum, r) => sum + r.total, 0)
  const rejected = rows.reduce((sum, r) => sum + r.rejected, 0)
  const largest = Math.max(...rows.map((r) => r.total))
  const silent = zones.filter((z) => z.week === 0)
  const base = zones.reduce((sum, z) => sum + z.base, 0)
  const now = zones.reduce((sum, z) => sum + z.now, 0)
  const waitingFlights = flights.filter((f) => f.status === 'Pendiente').length

  return (
    <>
      <div className="com-kpis">
        <Kpi value={reviewed.comunidad.ok + reviewed.comunidad.rejected} name="reportes de la comunidad" detail="ya revisados" />
        <Kpi value={reviewed.dron.ok + reviewed.dron.rejected} name="reportes de dron" detail="ya revisados" />
        <Kpi value={`${Math.round((rejected / total) * 100)} %`} name="rechazados" detail={`${rejected} de ${total}`} />
        <Kpi value={`${Math.round((1 - now / base) * 100)} %`} name="menos basura" detail={`quedan ${kilos(now)} de ${kilos(base)}`} />
      </div>

      <div className="ges-columns ges-columns--3">
        <section className="com-card ges-todo">
          <h2>Por atender</h2>
          <ul>
            <li>
              <a href="#admin/pendientes">
                <strong>{pending.length}</strong>
                <span>
                  <b>Reportes por revisar</b>
                  <small>{waitingFlights} con imágenes de dron</small>
                </span>
                <Icon name="arrow" size={18} />
              </a>
            </li>
            <li>
              <a href="#admin/zonas">
                <strong>{silent.length}</strong>
                <span>
                  <b>Zonas sin reportes en 7 días</b>
                  <small>{silent.map((z) => z.name).join(', ') || 'Todas tienen reportes'}</small>
                </span>
                <Icon name="arrow" size={18} />
              </a>
            </li>
          </ul>
        </section>

        <section className="com-card">
          <h2>Reportes por fuente</h2>
          <ul className="ges-bars">
            {rows.map((r) => (
              <li key={r.id}>
                <p>
                  <b>{sources[r.id]}</b>
                  <span>{r.total}</span>
                </p>
                <div aria-hidden="true">
                  <i style={{ width: `${(r.ok / largest) * 100}%` }} />
                  <i className="no" style={{ width: `${(r.rejected / largest) * 100}%` }} />
                </div>
                <small>
                  {r.ok} validados · {r.rejected} rechazados
                </small>
              </li>
            ))}
          </ul>
        </section>

        <section className="com-card">
          <h2>Basura que queda por zona</h2>
          <ul className="ges-zones">
            {zones.map((z) => (
              <li key={z.name}>
                {z.level ? <LevelDot level={z.level} /> : <span className="com-dot ges-nolevel">–</span>}
                <b>{z.name}</b>
                <span>{kilos(z.now)}</span>
              </li>
            ))}
          </ul>
        </section>
      </div>
      <p className="com-note">Cifras de ejemplo</p>
    </>
  )
}
