import { readyBenefits, total } from '../../data/acopio'
import { kilos, percent, pesos } from '../../data/formato'
import Icon from '../panel/Icon'
import { BarList, Kpi } from '../panel/Piezas'

export default function Inicio({ data }) {
  const { day, people, stock, orders } = data
  const kg = total(day.types)
  const bags = data.otherBags + people.filter((p) => p.bag).length
  const benefits = data.otherBenefits + people.reduce((sum, p) => sum + readyBenefits(p).length, 0)
  const rejection = kg + day.rejected ? (day.rejected / (kg + day.rejected)) * 100 : 0
  const stockKg = stock.reduce((sum, s) => sum + s.kg, 0)
  const ordersKg = orders.reduce((sum, o) => sum + o.kg, 0)

  const todo = [
    ['recicladores', benefits, 'Beneficios por entregar', `${data.newPeople} recicladores nuevos esta semana`],
    ['lotes', orders.length, 'Pedidos por armar', `Piden ${kilos(ordersKg)} y hay ${kilos(stockKg)}`],
  ]

  return (
    <>
      <div className="aco-start">
        <a href="#acopio/recibir">
          <Icon name="scan" size={24} />
          <span>
            <b>Recibir material</b>
            Alguien llega con un saco lleno
          </span>
          <Icon name="arrow" />
        </a>
        <a href="#acopio/entregar">
          <Icon name="bag" size={24} />
          <span>
            <b>Entregar saco</b>
            Alguien sale a recolectar
          </span>
          <Icon name="arrow" />
        </a>
      </div>

      <div className="com-kpis">
        <Kpi value={kilos(kg)} name="verificados hoy" detail={`${kg ? Math.round((day.highZones / kg) * 100) : 0} % de zonas de nivel 4 y 5`} />
        <Kpi value={pesos(day.paid)} name="pagados hoy" detail={`en ${day.attended} ${day.attended === 1 ? 'entrega' : 'entregas'} de hoy`} />
        <Kpi value={bags} name="sacos fuera" detail="entregados, sin devolver" />
        <Kpi value={percent(rejection)} name="rechazado" detail="del material que llegó hoy" />
      </div>

      <div className="ges-columns ges-columns--3">
        <section className="com-card ges-todo">
          <h2>Por atender</h2>
          <ul>
            {todo.map(([screen, value, name, detail]) => (
              <li key={screen}>
                <a href={`#acopio/${screen}`}>
                  <strong>{value}</strong>
                  <span>
                    <b>{name}</b>
                    <small>{detail}</small>
                  </span>
                  <Icon name="arrow" size={18} />
                </a>
              </li>
            ))}
          </ul>
        </section>
        <section className="com-card">
          <h2>Kilos por plástico</h2>
          <BarList items={Object.entries(day.types)} />
        </section>
        <section className="com-card">
          <h2>Kilos por origen</h2>
          <BarList items={Object.entries(day.origins)} />
        </section>
      </div>
    </>
  )
}
