import { kilos, percent } from '../../data/formato'
import { summary } from '../../data/transformadora'
import { BarList, Columns, Kpi } from '../panel/Piezas'

export default function Resumen({ data }) {
  const s = summary(data)
  return (
    <>
      <div className="com-kpis">
        <Kpi
          value={s.active}
          name="pedidos en curso"
          detail={s.waiting ? `${s.waiting} por recibir en tu planta` : 'ninguno por recibir'}
        />
        <Kpi value={kilos(s.kg)} name="comprados este mes" detail={`${Math.round(s.coast)} % viene de playas y caños`} />
        <Kpi value={percent(s.onTime)} name="entregado a tiempo" detail={`${data.deliveries.days} días en promedio`} />
        <Kpi value={percent(s.accepted)} name="aceptado en planta" detail={`${percent(s.difference)} de diferencia de peso`} />
      </div>

      <div className="ges-columns ges-columns--3">
        <section className="com-card ges-chart">
          <h2>Kilos comprados por mes</h2>
          <Columns items={s.months} />
        </section>

        <section className="com-card">
          <h2>Pedidos por estado</h2>
          <BarList items={s.states} />
          <a className="com-link" href="#transformadora/compras">
            Ver mis compras
          </a>
        </section>

        <section className="com-card">
          <h2>Kilos por origen</h2>
          <BarList items={s.origins} />
          <p className="com-help">Compras de este mes. Todo el material tiene origen conocido.</p>
        </section>
      </div>
      <p className="com-note">Cifras de ejemplo</p>
    </>
  )
}
