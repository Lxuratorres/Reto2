import { kilos } from '../../data/formato'
import { BarList, Columns, Kpi } from '../panel/Piezas'
import { Groups } from './Retos'

const sum = (list, value) => list.reduce((total, item) => total + value(item), 0)

export default function Resumen({ data }) {
  const { benefits, week, zones, challenges, gradeA, reduction, goals } = data
  const total = sum(week, ([, kg]) => kg)
  const used = sum(benefits, (b) => b.used)
  const slots = sum(benefits, (b) => b.slots)
  const joined = sum(challenges, (c) => c.groups.filter((g) => !g.invited).length)
  // El reto con grupos que termina antes
  const next = challenges.filter((c) => c.groups.length).sort((a, b) => a.end.localeCompare(b.end))[0]

  return (
    <>
      <div className="com-kpis">
        <Kpi value={kilos(total)} name="recuperados esta semana" detail={`${kilos(gradeA)} de Grado A`} />
        <Kpi value={used} name="recicladores beneficiados" detail={`${slots ? Math.round((used / slots) * 100) : 0} % de los cupos usados`} />
        <Kpi value={`${reduction} %`} name="menos basura" detail="en las zonas que apoyas" />
        <Kpi value={joined} name="grupos en tus retos" detail={`${goals} metas cumplidas`} />
      </div>

      <div className="ges-columns ges-columns--3">
        <section className="com-card ges-chart">
          <h2>Kilos por día</h2>
          <Columns items={week} />
        </section>

        <section className="com-card">
          <h2>Kilos por zona que apoyas</h2>
          {zones.length ? <BarList items={zones} /> : <p className="com-help">Aún no llega material de tus zonas esta semana.</p>}
        </section>

        <section className="com-card emp-next">
          <h2>{next ? `Reto ${next.name}` : 'Tus retos'}</h2>
          {next ? <Groups challenge={next} /> : <p className="com-help">Todavía no hay grupos inscritos en tus retos.</p>}
          <a className="com-link" href="#empresa/retos">
            {challenges.length ? 'Ver todos los retos' : 'Crear un reto'}
          </a>
        </section>
      </div>
    </>
  )
}
