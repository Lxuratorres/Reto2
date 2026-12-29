import { useRef, useState } from 'react'
import { openFile } from '../../api'
import { kilos, percent, shortDate } from '../../data/formato'
import { stateIndex, states } from '../../data/transformadora'
import { confirmArrival } from '../../data/transformadoraApi'
import Icon from '../panel/Icon'
import { Facts, Field } from '../panel/Piezas'

const filters = {
  'En curso': (o) => o.state !== 'entregado',
  'Por recibir': (o) => o.state === 'vendido',
  Entregados: (o) => o.state === 'entregado',
}
const tone = { vendido: 'com-status--recoleccion', entregado: 'com-status--limpio' }
const last = states.length - 1

function Reception({ order, form, setForm, onConfirm }) {
  const set = (key) => (value) => setForm({ order: order.id, ...form, [key]: value })
  const received = Number(form.received)
  const accepted = Number(form.accepted)
  const tooMany = form.accepted !== '' && form.received !== '' && accepted > received
  const ready = received > 0 && form.accepted !== '' && !tooMany
  const rejected = received - accepted

  return (
    <form
      className="tra-reception"
      onSubmit={(e) => {
        e.preventDefault()
        if (ready) onConfirm(received, accepted)
      }}
    >
      <h3>¿Ya llegó a tu planta?</h3>
      <div className="tra-pair">
        <Field label="Kilos recibidos" digits value={form.received} onValue={set('received')} maxLength={5} placeholder={String(order.kg)} />
        <Field label="Kilos aceptados" digits value={form.accepted} onValue={set('accepted')} maxLength={5} placeholder="0" />
      </div>
      <div className="ges-submit">
        <p className={tooMany ? 'com-error' : 'com-help'} role="status">
          {tooMany
            ? 'No puedes aceptar más de lo que llegó.'
            : !ready
              ? 'Pesa el material y escribe los dos datos.'
              : rejected
                ? `Rechazas ${kilos(rejected)}, el ${percent((rejected / received) * 100)}.`
                : 'Aceptas todo lo que llegó.'}
        </p>
        <button type="submit" className="ges-btn" disabled={!ready}>
          Confirmar
        </button>
      </div>
    </form>
  )
}

export default function Compras({ data, run, draft, setDraft }) {
  const [filter, setFilter] = useState('En curso')
  const [selected, setSelected] = useState(draft?.order)
  const detail = useRef(null)
  // Lo que espera una respuesta va primero
  const list = data.orders
    .filter(filters[filter])
    .sort((a, b) => (b.state === 'vendido') - (a.state === 'vendido') || b.id - a.id)
  const order = list.find((o) => o.id === selected) ?? list[0]
  const step = order && stateIndex(order)
  const form = draft?.order === order?.id && draft ? draft : { received: '', accepted: '' }

  const choose = (id) => {
    setSelected(id)
    // En celular y tablet el detalle queda debajo de la lista
    if (window.matchMedia('(max-width: 1199px)').matches) detail.current.scrollIntoView()
  }

  const confirm = async (received, accepted) => {
    const ok = await run(() => confirmArrival(order, received, accepted), `Recibiste el pedido PED-${order.id}.`)
    if (ok) setDraft(undefined)
  }

  return (
    <div className="ges-columns">
      <section className="com-card tra-orders">
        <div className="com-filters" role="group" aria-label="Filtrar pedidos">
          {Object.entries(filters).map(([name, test]) => (
            <button key={name} type="button" aria-pressed={filter === name} onClick={() => setFilter(name)}>
              {name} · {data.orders.filter(test).length}
            </button>
          ))}
        </div>
        <ul className="ges-list">
          {list.map((o) => (
            <li key={o.id}>
              <button type="button" aria-pressed={o === order} onClick={() => choose(o.id)}>
                <span className="ges-item">
                  <b>
                    {kilos(o.kg)} de {o.type}, Grado {o.grade}
                  </b>
                  <small>
                    PED-{o.id} · {o.date ? `para el ${shortDate(o.date)}` : 'fecha por acordar'}
                  </small>
                </span>
                <span className={`com-status ${tone[o.state] ?? ''}`}>{states[stateIndex(o)].name}</span>
              </button>
            </li>
          ))}
        </ul>
        {!list.length && <p className="com-help">No hay pedidos aquí.</p>}
      </section>

      {order && (
        <section className="com-card tra-detail" ref={detail}>
          <h2>Pedido PED-{order.id}</h2>
          <ol className="tra-track">
            {states.map((s, i) => {
              const done = i < step || step === last
              return (
                <li key={s.id} className={i > step ? 'next' : undefined} aria-current={i === step ? 'step' : undefined}>
                  <span className={`com-num ${done ? 'done' : ''}`}>{done ? <Icon name="check" size={14} /> : i + 1}</span>
                  <p>
                    <b>{s.name}</b>
                    {i === step && s.text}
                  </p>
                </li>
              )
            })}
          </ol>
          <Facts
            items={[
              ['Material', `${kilos(order.kg)} de ${order.type}, Grado ${order.grade}`],
              ['Origen', order.place || 'Se sabe al reservar el lote'],
              order.lot && [
                'Lote',
                <a key="l" className="com-link" href={`#lote/HV-${order.lot}`} target="_blank" rel="noreferrer">
                  HV-{order.lot}, ficha verificable
                </a>,
              ],
              order.certificate && [
                'Certificado',
                <button
                  key="c"
                  type="button"
                  className="com-link"
                  onClick={() => openFile(`/lotes/HV-${order.lot}/certificado`).catch((e) => window.alert(e.message))}
                >
                  {order.certificate.numero}
                </button>,
              ],
              order.received > 0 && ['Recibido', kilos(order.received)],
              order.received > 0 && ['Aceptado', kilos(order.accepted)],
            ].filter(Boolean)}
          />
          {order.state === 'vendido' && (
            <Reception order={order} form={form} setForm={setDraft} onConfirm={confirm} />
          )}
        </section>
      )}
    </div>
  )
}
