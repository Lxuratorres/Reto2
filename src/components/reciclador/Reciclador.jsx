import { useState } from 'react'
import { dateTime, kilos, pesos } from '../../data/formato'
import { askCenter, cancelAsk, loadReciclador, markBag } from '../../data/recicladorApi'
import Gestion, { Remoto } from '../panel/Gestion'
import { ImpactoDetalle, ImpactoKpis } from '../panel/Impacto'
import { Choice, Facts } from '../panel/Piezas'
import { Etiqueta } from '../panel/Qr'
import Rastro from '../panel/Rastro'

function Resumen({ data, run }) {
  const { saco, resumen } = data
  return (
    <>
      <ImpactoKpis data={resumen} own />
      {!data.centro && (
        <div className="cen-state cen-state--pendiente">
          <b>{data.solicitud ? `Pediste entrar a ${data.solicitud.nombre}` : 'Todavía no estás en un centro'}</b>
          <p>
            {data.solicitud
              ? 'Cuando te acepten y te entreguen tu carnet, tus entregas aparecerán aquí.'
              : 'Tus kilos y tu dinero se suman cuando un centro pesa lo que llevas.'}
          </p>
          <p>
            <a className="com-link" href="#reciclador/centro">
              {data.solicitud ? 'Ver mi solicitud' : 'Elegir un centro'}
            </a>
          </p>
        </div>
      )}
      {saco && (
        <section className="com-card cen-stack">
          <h2>Tu saco {saco.saco}</h2>
          <Rastro trip={saco} />
          <p className="com-help">Marca cómo vas. Si das permiso, se guarda también tu ubicación.</p>
          <div className="cen-row">
            {[
              ['recolectando', 'Estoy recolectando'],
              ['lleno', 'Ya se llenó'],
              ['en_camino', 'Voy para el centro'],
            ].map(([id, text]) => (
              <button key={id} type="button" className="ges-btn ges-btn--line" onClick={() => run(() => markBag(id), 'El centro ya puede verlo.')}>
                {text}
              </button>
            ))}
          </div>
        </section>
      )}
      <ImpactoDetalle data={resumen} />
    </>
  )
}

function Entregas({ data }) {
  if (!data.entregas.length)
    return (
      <section className="com-card">
        <p className="com-help">Aquí verás cada entrega con sus kilos y lo que te pagaron.</p>
      </section>
    )
  return (
    <ul className="cen-stack" style={{ padding: 0, margin: 0, listStyle: 'none' }}>
      {data.entregas.map((e) => (
        <li key={e.codigo} className="com-card cen-stack">
          <div className="cen-row" style={{ justifyContent: 'space-between' }}>
            <h2>{pesos(e.total)}</h2>
            <span className="com-help">
              {dateTime(e.fecha)} · {e.codigo}
            </span>
          </div>
          <p>
            {e.centro}
            {e.lugar && `, recolectado en ${e.lugar}`}
          </p>
          <ul className="cen-list">
            {e.lineas.map((l, i) => (
              <li key={i}>
                <span>
                  <b>{l.material}</b>
                  <small>{l.aceptado ? `${kilos(l.kg)} a ${pesos(l.precio_kg)} el kilo` : `${kilos(l.kg)}, no se pudo aceptar`}</small>
                </span>
                <span>{l.aceptado ? pesos(l.subtotal) : 'Sin pago'}</span>
              </li>
            ))}
            {e.bono > 0 && (
              <li>
                <span>
                  <b>Bono de zona</b>
                </span>
                <span>{pesos(e.bono)}</span>
              </li>
            )}
          </ul>
        </li>
      ))}
    </ul>
  )
}

function MiCentro({ data, run }) {
  const [choice, setChoice] = useState('')
  const others = data.centros.filter((c) => c.id !== data.centro?.id && c.id !== data.solicitud?.id)
  return (
    <div className="ges-columns">
      <section className="com-card cen-stack">
        <h2>{data.centro ? data.centro.nombre : 'Vas por tu cuenta'}</h2>
        {data.centro && (
          <Facts
            items={[
              ['Dirección', data.centro.direccion || 'Sin registrar'],
              ['Horario', data.centro.horario || 'Sin registrar'],
              ['Recibe', data.centro.materiales || 'Sin registrar'],
              data.grupo && ['Tu grupo', data.grupo],
            ].filter(Boolean)}
          />
        )}
        {data.carnet ? (
          <>
            <h3>Tu carnet</h3>
            <Etiqueta code={data.carnet} lines={[['Reciclador', data.nombre]]} />
            <p className="com-help">Muéstralo en el centro para pedir un saco.{data.tag && ' También tiene un tag: basta con acercarlo al lector.'}</p>
          </>
        ) : (
          <p className="com-help">El centro te entrega el carnet cuando te acepta.</p>
        )}
      </section>
      <section className="com-card cen-stack">
        {data.solicitud && (
          <div className="cen-state cen-state--pendiente">
            <b>Pediste entrar a {data.solicitud.nombre}</b>
            <p>Acércate con tu cédula para que te acepten.</p>
            <p>
              <button type="button" className="com-link" onClick={() => run(cancelAsk, 'Cancelaste la solicitud.')}>
                Cancelar solicitud
              </button>
            </p>
          </div>
        )}
        <h2>{data.centro ? 'Cambiar de centro' : 'Elige un centro'}</h2>
        {!others.length && <p className="com-help">No hay más centros aprobados por ahora.</p>}
        {others.length > 0 && (
          <>
            <Choice
              legend="Centro"
              name="center"
              value={choice}
              onValue={setChoice}
              options={others.map((c) => [c.id, c.nombre, [c.direccion, c.horario].filter(Boolean).join(' · ')])}
            />
            <button
              type="button"
              className="ges-btn"
              disabled={!others.some((c) => c.id === choice)}
              onClick={() => run(() => askCenter(choice), 'Solicitud enviada.')}
            >
              Pedir entrar
            </button>
          </>
        )}
      </section>
    </div>
  )
}

// Lo que hizo el centro mientras la persona tenía el panel abierto
function news(before, now) {
  const paid = now.entregas.filter((e) => !before.entregas.some((b) => b.codigo === e.codigo))
  return [
    now.centro && now.centro.id !== before.centro?.id && `${now.centro.nombre} te aceptó. Tu carnet es ${now.carnet}.`,
    before.solicitud && !now.solicitud && now.centro?.id === before.centro?.id && `${before.solicitud.nombre} no aceptó tu solicitud.`,
    now.saco && now.saco.id !== before.saco?.id && `Te entregaron el saco ${now.saco.saco}, hacia ${now.saco.destino}.`,
    ...paid.map((e) => `${e.centro} te pagó ${pesos(e.total)}.`),
  ].filter(Boolean)
}

const screens = {
  resumen: { label: 'Resumen', icon: 'summary', title: 'Lo que has logrado', text: 'Tu dinero, tus kilos y tu huella de carbono.', Screen: Resumen },
  entregas: { label: 'Mis entregas', short: 'Entregas', icon: 'list', text: 'Lo que llevaste y cómo se calculó cada pago.', Screen: Entregas },
  centro: { label: 'Mi centro', short: 'Centro', icon: 'building', text: 'Tu carnet y el centro donde entregas.', Screen: MiCentro },
}

export default function Reciclador({ view }) {
  return (
    <Remoto load={loadReciclador}>
      {(data) => (
        <Gestion base="reciclador" role="Reciclador" screens={screens} initialData={data} view={view} reload={loadReciclador} news={news} shift={false} />
      )}
    </Remoto>
  )
}
