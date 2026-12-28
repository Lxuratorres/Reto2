import { reduction } from '../../data/alcaldia'
import { kilos, percent } from '../../data/formato'
import { BarList, Columns, Kpi } from '../panel/Piezas'

export default function Resumen({ data }) {
  const { recyclers, zones } = data
  const ranking = zones.map((z) => [z.name, reduction(z)]).sort((a, b) => b[1] - a[1])

  return (
    <>
      <div className="com-kpis">
        <Kpi value={kilos(data.kg)} name="recuperados" detail="desde que empezó el programa" />
        <Kpi
          value={recyclers.alone + recyclers.groups}
          name="recicladores activos"
          detail={`${recyclers.groups} en grupos y ${recyclers.alone} solos`}
        />
        <Kpi value={`$${data.paid.toLocaleString('es-CO')} M`} name="pagados a recicladores" detail="millones de pesos" />
        <Kpi
          value={data.daysToImprove ? `${data.daysToImprove} días` : 'Sin datos'}
          name="para bajar de nivel"
          detail="una zona crítica, en promedio"
        />
      </div>

      <div className="ges-columns ges-columns--3">
        <section className="com-card ges-chart">
          <h2>Kilos recuperados por semana</h2>
          <Columns items={data.weeks} />
        </section>

        <section className="com-card">
          <h2>Zonas que más han mejorado</h2>
          <BarList items={ranking} max={100} format={percent} />
          <a className="com-link" href="#alcaldia/zonas">
            Ver todas las zonas
          </a>
        </section>

        <section className="com-card">
          <h2>De dónde sale el plástico</h2>
          {data.origins.length ? (
            <BarList items={data.origins} max={100} format={percent} />
          ) : (
            <p className="com-help">Todavía no se ha recibido material en los acopios.</p>
          )}
        </section>
      </div>
    </>
  )
}
