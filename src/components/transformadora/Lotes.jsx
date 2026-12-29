import { useState } from 'react'
import { openFile } from '../../api'
import { kilos, pesos, presentaciones } from '../../data/formato'
import { gradeUses } from '../../data/transformadora'
import { reserveLot } from '../../data/transformadoraApi'
import { Facts } from '../panel/Piezas'

export default function Lotes({ data, run }) {
  const [error, setError] = useState('')
  const reserve = (lot) => {
    run(
      () => reserveLot(lot),
      (order) => `Lote HV-${lot.id} reservado. Es tu pedido ${order.codigo}.`,
    )
  }

  return (
    <>
      {error && (
        <p className="com-error" role="alert">
          {error}
        </p>
      )}
      {data.lots.length > 0 && (
        <ul className="tra-lots">
          {data.lots.map((l) => (
            <li key={l.id} className="com-card">
              <p className="com-help">HV-{l.id}</p>
              {l.photo && <img src={l.photo} alt="" style={{ width: '100%', height: 140, objectFit: 'cover', borderRadius: 12 }} />}
              <h2>{l.name || `${l.type}, Grado ${l.grade}`}</h2>
              {l.text && <p className="com-help">{l.text}</p>}
              <strong>{kilos(l.kg)}</strong>
              <Facts
                items={[
                  ['Material', `${l.type}, Grado ${l.grade}`],
                  ['Se entrega', presentaciones[l.form]],
                  ['Precio', l.price != null ? `${pesos(l.price)} por kilo` : 'A convenir'],
                  ['Origen', l.place],
                  ['Sirve para', gradeUses[l.grade]],
                  ['Certificado', l.certificate ? l.certificate.numero : 'Sin certificado'],
                  [
                    'Centro',
                    <a key="c" className="com-link" href={`#centro/${l.centerCode}`} target="_blank" rel="noreferrer">
                      {l.center}
                    </a>,
                  ],
                ]}
              />
              {l.certificate && (
                <button
                  type="button"
                  className="ges-btn ges-btn--line"
                  aria-label={`Ver certificado de HV-${l.id}`}
                  onClick={() => openFile(`/lotes/HV-${l.id}/certificado`).catch((e) => setError(e.message))}
                >
                  Ver certificado
                </button>
              )}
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
