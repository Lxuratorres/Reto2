import { makeLot } from '../../data/acopio'
import { kilos, shortDate } from '../../data/formato'

export default function Lotes({ data, save }) {
  const { stock, orders, lots } = data

  const create = (material, order) => {
    const next = makeLot(data, material, order)
    const [lot] = next.lots
    save(next, `Lote HV-${lot.id} creado${order ? ` para ${order.company}` : ' y publicado'}.`, true)
  }

  return (
    <div className="ges-columns ges-columns--3 aco-lots">
      <section className="com-card">
        <h2>Material disponible</h2>
        <ul className="ges-rows">
          {stock.map((s) => (
            <li key={s.type + s.grade}>
              <span>
                <strong>{kilos(s.kg)}</strong>
                {s.type}, Grado {s.grade}
              </span>
              <button
                type="button"
                className="ges-btn ges-btn--line"
                aria-label={`Crear lote de ${s.type}, Grado ${s.grade}`}
                onClick={() => create(s)}
              >
                Crear lote
              </button>
            </li>
          ))}
        </ul>
        <p className="com-help">
          {stock.length ? 'El lote se lleva todo el material de esa línea.' : 'Todo el material ya está en lotes.'}
        </p>
      </section>

      <section className="com-card">
        <h2>Pedidos por armar</h2>
        {!orders.length && <p className="com-help">No hay pedidos pendientes.</p>}
        <ul className="ges-rows">
          {orders.map((o) => {
            const available = stock.find((s) => s.type === o.type && s.grade === o.grade)?.kg ?? 0
            const short = Math.round((o.kg - available) * 10) / 10
            return (
              <li key={o.id}>
                <span>
                  <b>{o.company}</b>
                  {kilos(o.kg)} de {o.type}, Grado {o.grade}
                  <small>Para el {shortDate(o.date)}</small>
                </span>
                {short > 0 ? (
                  <span className="com-status com-status--recoleccion">Faltan {kilos(short)}</span>
                ) : (
                  <button
                    type="button"
                    className="ges-btn"
                    aria-label={`Armar lote para ${o.company}, ${o.type}`}
                    onClick={() => create(o, o)}
                  >
                    Armar lote
                  </button>
                )}
              </li>
            )
          })}
        </ul>
      </section>

      <section className="com-card">
        <h2>Lotes</h2>
        <ul className="ges-rows">
          {lots.map((l) => (
            <li key={l.id}>
              <span>
                <b>HV-{l.id}</b>
                {kilos(l.kg)} de {l.type}, Grado {l.grade}
                {l.company && <small>{l.company}</small>}
              </span>
              <span className={`com-status ${l.company ? 'com-status--limpio' : ''}`}>
                {l.company ? 'Reservado' : 'Publicado'}
              </span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  )
}
