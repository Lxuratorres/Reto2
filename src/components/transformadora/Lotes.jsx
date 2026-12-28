import { kilos } from '../../data/formato'
import { gradeUses } from '../../data/transformadora'
import { reserveLot } from '../../data/transformadoraApi'
import { Facts } from '../panel/Piezas'

export default function Lotes({ data, run }) {
  const reserve = (lot) => {
    run(
      () => reserveLot(lot),
      (order) => `Lote HV-${lot.id} reservado. Es tu pedido ${order.codigo}.`,
    )
  }

  return (
    <>
      {data.lots.length > 0 && (
        <ul className="tra-lots">
          {data.lots.map((l) => (
            <li key={l.id} className="com-card">
              <p className="com-help">HV-{l.id}</p>
              <h2>
                {l.type}, Grado {l.grade}
              </h2>
              <strong>{kilos(l.kg)}</strong>
              <Facts
                items={[
                  ['Origen', l.place],
                  ['Sirve para', gradeUses[l.grade]],
                ]}
              />
              <button type="button" className="ges-btn" aria-label={`Reservar lote HV-${l.id}`} onClick={() => reserve(l)}>
                Reservar lote
              </button>
            </li>
          ))}
        </ul>
      )}
      <section className="com-card tra-ask">
        <div>
          <h2>{data.lots.length ? '¿No está lo que buscas?' : 'No hay lotes disponibles'}</h2>
          <p className="com-help">Pide el material que necesitas y el acopio lo reúne para ti.</p>
        </div>
        <a className="ges-btn ges-btn--line" href="#transformadora/pedir">
          Hacer pedido
        </a>
      </section>
    </>
  )
}
