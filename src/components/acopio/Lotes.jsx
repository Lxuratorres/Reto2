import { createLot, dispatchLot, prepareOrder } from '../../data/acopioApi'
import { kilos, shortDate } from '../../data/formato'

const lotStatus = {
  publicado: ['Publicado', ''],
  reservado: ['Reservado', 'com-status--recoleccion'],
  vendido: ['En camino', 'com-status--recoleccion'],
  entregado: ['Entregado', 'com-status--limpio'],
  verificado: ['Verificado', ''],
  recolectado: ['Recolectado', ''],
}

export default function Lotes({ data, run }) {
  const { stock, orders, lots } = data

  const create = (material, order) =>
    run(
      () => createLot(material, order),
      (lot) => `Lote ${lot.codigo} creado${order ? ` para ${order.company}` : ' y publicado'}.`,
    )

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
                  <span className="aco-lot-end">
                    <span className="com-status com-status--recoleccion">Faltan {kilos(short)}</span>
                    {o.state === 'enviado' && (
                      <button
                        type="button"
                        className="com-link"
                        aria-label={`Avisar que se está preparando el pedido de ${o.company}, ${o.type}`}
                        onClick={() => run(() => prepareOrder(o), `Le avisaste a ${o.company} que su pedido está en preparación.`)}
                      >
                        Avisar que va en preparación
                      </button>
                    )}
                  </span>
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
        {!lots.length && <p className="com-help">Todavía no has armado lotes.</p>}
        <ul className="ges-rows">
          {lots.map((l) => (
            <li key={l.id}>
              <span>
                <b>HV-{l.id}</b>
                {kilos(l.kg)} de {l.type}, Grado {l.grade}
                {l.company && <small>{l.company}</small>}
              </span>
              <span className="aco-lot-end">
                <span className={`com-status ${lotStatus[l.state][1]}`}>{lotStatus[l.state][0]}</span>
                {l.state === 'reservado' && (
                  <button
                    type="button"
                    className="ges-btn ges-btn--line"
                    aria-label={`Despachar lote HV-${l.id}`}
                    onClick={() => run(() => dispatchLot(l), `Lote HV-${l.id} despachado a ${l.company}.`)}
                  >
                    Despachar
                  </button>
                )}
                <a className="com-link" href={`#lote/HV-${l.id}`}>
                  Ver historial
                </a>
              </span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  )
}
