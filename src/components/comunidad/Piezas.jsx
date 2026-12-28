import { benefitGoal, statuses, summary } from '../../data/comunidad'
import { Kpi } from '../panel/Piezas'

// Piezas que se repiten en varias pantallas de comunidad

export function ContributionKpis({ reports, children }) {
  const s = summary(reports)
  return (
    <div className="com-kpis">
      <Kpi value={s.sent} name="reportes enviados" detail={`${s.recent} en los últimos 30 días`} />
      <Kpi value={s.verified} name="verificados" detail={`${s.percent} % de los tuyos`} />
      <Kpi value={s.cleaned} name="puntos limpiados" detail="gracias a tus reportes" />
      {children}
    </div>
  )
}

export function Status({ status }) {
  return <span className={`com-status com-status--${status}`}>{statuses[status].label}</span>
}

export function NextBenefit({ reports }) {
  const done = Math.min(summary(reports).verified, benefitGoal)
  const left = benefitGoal - done
  return (
    <section className="com-card com-next">
      <h2>{left ? 'Estás cerca de tu próximo beneficio' : '¡Llegaste a tu próximo beneficio!'}</h2>
      <p>
        {left === 1 ? 'Te falta 1 reporte verificado' : `Te faltan ${left} reportes verificados`}: llevas{' '}
        {done} de {benefitGoal}.
      </p>
      <div className="com-ticks" aria-hidden="true">
        {Array.from({ length: benefitGoal }, (_, i) => (
          <i key={i} className={i < done ? 'on' : undefined} />
        ))}
      </div>
    </section>
  )
}

// cleaned de total reportes del mes ya quedaron limpios
export function CleanProgress({ cleaned = 0, total = 0 }) {
  const percent = total ? Math.round((cleaned / total) * 100) : 0
  return (
    <div className="com-progress">
      <p>
        <span>Puntos limpiados este mes</span>
        <b>{percent} %</b>
      </p>
      <div aria-hidden="true">
        <i style={{ width: `${percent}%` }} />
      </div>
    </div>
  )
}

export const ago = (days) => (days === 0 ? 'hoy' : days === 1 ? 'ayer' : `hace ${days} días`)
