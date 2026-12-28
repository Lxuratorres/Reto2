import { BarList, Kpi, LevelDot } from '../panel/Piezas'

export default function Reportes({ data }) {
  const { received, valid, invalid } = data.reports
  const active = data.zones.filter((z) => z.week > 0).sort((a, b) => b.week - a.week)
  const silent = data.zones.filter((z) => z.week === 0)

  return (
    <>
      <div className="com-kpis">
        <Kpi value={received} name="reportes recibidos" detail="de la comunidad" />
        <Kpi value={valid} name="validados" detail={`${received ? Math.round((valid / received) * 100) : 0} % de los recibidos`} />
        <Kpi value={invalid} name="rechazados" detail={`${data.reports.pending} por revisar`} />
        <Kpi
          value={data.daysToImprove ? `${data.daysToImprove} días` : 'Sin datos'}
          name="para bajar de nivel"
          detail="una zona crítica, en promedio"
        />
      </div>

      <div className="ges-columns">
        <section className="com-card">
          <h2>Reportes validados en los últimos 7 días</h2>
          {active.length ? (
            <BarList items={active.map((z) => [z.name, z.week])} />
          ) : (
            <p className="com-help">No hay reportes validados esta semana.</p>
          )}
        </section>

        <section className="com-card">
          <h2>Zonas sin reportes en 7 días</h2>
          {silent.length ? (
            <>
              <ul className="ges-zones">
                {silent.map((z) => (
                  <li key={z.name}>
                    {z.level ? <LevelDot level={z.level} /> : <span className="com-dot ges-nolevel">–</span>}
                    <b>{z.name}</b>
                    <span>{z.level ? `Nivel ${z.level}` : 'Sin nivel'}</span>
                  </li>
                ))}
              </ul>
              <p className="com-help">Que nadie reporte no quiere decir que estén limpias. Conviene revisarlas.</p>
            </>
          ) : (
            <p className="com-help">Todas las zonas tienen reportes recientes.</p>
          )}
        </section>
      </div>
    </>
  )
}
