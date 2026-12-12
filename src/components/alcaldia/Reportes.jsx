import { BarList, Kpi, LevelDot } from '../panel/Piezas'

export default function Reportes({ data }) {
  const { received, valid, invalid } = data.reports
  const active = data.zones.filter((z) => z.week > 0).sort((a, b) => b.week - a.week)
  const silent = data.zones.filter((z) => z.week === 0)

  return (
    <>
      <div className="com-kpis">
        <Kpi value={received} name="reportes recibidos" detail="de la comunidad" />
        <Kpi value={valid} name="validados" detail={`${Math.round((valid / received) * 100)} % de los recibidos`} />
        <Kpi value={invalid} name="sin validar" detail="no se han podido confirmar" />
        <Kpi value={`${data.daysToImprove} días`} name="para bajar de nivel" detail="una zona crítica, en promedio" />
      </div>

      <div className="ges-columns">
        <section className="com-card">
          <h2>Reportes validados en los últimos 7 días</h2>
          <BarList items={active.map((z) => [z.name, z.week])} />
        </section>

        <section className="com-card">
          <h2>Zonas sin reportes en 7 días</h2>
          {silent.length ? (
            <>
              <ul className="ges-zones">
                {silent.map((z) => (
                  <li key={z.name}>
                    <LevelDot level={z.level} />
                    <b>{z.name}</b>
                    <span>Nivel {z.level}</span>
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
      <p className="com-note">Cifras de ejemplo</p>
    </>
  )
}
