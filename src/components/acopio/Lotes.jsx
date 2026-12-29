import { useState } from 'react'
import { openFile } from '../../api'
import { createLot, dispatchLot, prepareOrder, undoLot, uploadCertificate } from '../../data/acopioApi'
import { kilos, pesos, presentaciones, shortDate, today } from '../../data/formato'
import { Field, PhotoField } from '../panel/Piezas'

const lotStatus = {
  publicado: ['A la venta', 'com-status--limpio'],
  reservado: ['Reservado', 'com-status--recoleccion'],
  vendido: ['En camino', 'com-status--recoleccion'],
  entregado: ['Entregado', 'com-status--limpio'],
  verificado: ['Falta certificado', 'com-status--rechazado'],
  recolectado: ['Recolectado', ''],
}
const toNumber = (text) => Number(String(text).replace(',', '.')) || 0

function Product({ form, setForm, onCancel, onSave }) {
  const [error, setError] = useState('')
  const set = (key) => (value) => setForm({ ...form, [key]: value })
  const kg = toNumber(form.kg)
  const tooMuch = kg > form.available
  const missing = [form.name.trim().length < 3 && 'el nombre', !(kg > 0) && 'los kilos'].filter(Boolean)
  return (
    <form
      className="com-card ges-form"
      onSubmit={(e) => {
        e.preventDefault()
        if (!missing.length && !tooMuch) onSave({ ...form, kg })
      }}
    >
      <h2>
        {form.order ? `Producto para ${form.order.company}` : 'Cargar producto'}: {form.type}, Grado {form.grade}
      </h2>
      <Field label="Nombre del producto" value={form.name} onValue={set('name')} maxLength={80} placeholder="Ej.: PET transparente en hojuela" />
      <div className="ges-pair ges-pair--even">
        <Field label="Cómo se entrega">
          <select value={form.form} onChange={(e) => set('form')(e.target.value)}>
            {Object.entries(presentaciones).map(([id, name]) => (
              <option key={id} value={id}>
                {name}
              </option>
            ))}
          </select>
        </Field>
        <Field
          label="Kilos"
          note={`Hay ${kilos(form.available)}`}
          placeholder="Cuántos vas a vender"
          inputMode="decimal"
          value={form.kg}
          disabled={Boolean(form.order)}
          onValue={(value) => /^\d*[.,]?\d{0,2}$/.test(value) && set('kg')(value)}
          maxLength={8}
        />
      </div>
      {!form.order && (
        <button type="button" className="com-link" style={{ justifySelf: 'start', alignSelf: 'flex-start' }} onClick={() => set('kg')(String(form.available).replace('.', ','))}>
          Usar todo: {kilos(form.available)}
        </button>
      )}
      <Field label="Precio de venta por kilo" note="Vacío = a convenir" digits value={form.price} onValue={set('price')} maxLength={6} placeholder="2500" />
      <Field label="Descripción" note="Opcional" value={form.text} onValue={set('text')} maxLength={300} placeholder="Color, limpieza, tamaño…" />
      <PhotoField label="Foto del producto" value={form.photo} onValue={set('photo')} onError={setError} />
      <div className="ges-submit ges-submit--end">
        <p className={tooMuch || error ? 'com-error' : 'com-help'} role="status">
          {error || (tooMuch ? `Solo hay ${kilos(form.available)}.` : missing.length ? `Falta: ${missing.join(' y ')}` : 'Listo para guardar')}
        </p>
        <button type="button" className="ges-btn ges-btn--line" onClick={onCancel}>
          Cancelar
        </button>
        <button type="submit" className="ges-btn" disabled={missing.length > 0 || tooMuch}>
          Guardar producto
        </button>
      </div>
    </form>
  )
}

function Certificate({ lot, center, run, onDone }) {
  const [form, setForm] = useState({ number: '', issuer: center, date: today(), file: null })
  const set = (key) => (value) => setForm({ ...form, [key]: value })
  const ready = form.number.trim().length > 1 && form.issuer.trim().length > 2 && form.date && form.file
  return (
    <form
      className="cen-stack"
      style={{ flexBasis: '100%' }}
      onSubmit={async (e) => {
        e.preventDefault()
        const ok = await run(
          () => uploadCertificate(lot, form),
          lot.state === 'verificado' ? `HV-${lot.id} quedó certificado y a la venta.` : `Certificado de HV-${lot.id} guardado.`,
        )
        if (ok) onDone()
      }}
    >
      <div className="ges-pair ges-pair--even">
        <Field label="Número del certificado" value={form.number} onValue={set('number')} maxLength={40} placeholder="CERT-001" />
        <Field label="Fecha">
          <input type="date" value={form.date} max={today()} onChange={(e) => set('date')(e.target.value)} />
        </Field>
      </div>
      <Field label="Quién lo emite" value={form.issuer} onValue={set('issuer')} maxLength={120} />
      <label className="cen-file">
        <span>Archivo del certificado</span>
        <input type="file" accept=".pdf,.jpg,.jpeg,.png" onChange={(e) => set('file')(e.target.files[0] ?? null)} />
        <small>PDF, JPG o PNG de hasta 10 MB</small>
      </label>
      <div className="cen-row">
        <button type="submit" className="ges-btn" disabled={!ready}>
          {lot.state === 'verificado' ? 'Certificar y publicar' : 'Guardar certificado'}
        </button>
        <button type="button" className="ges-btn ges-btn--line" onClick={onDone}>
          Cancelar
        </button>
      </div>
    </form>
  )
}

export default function Lotes({ data, run, draft, setDraft }) {
  const { stock, orders, lots } = data
  const [certifying, setCertifying] = useState(null)
  const [error, setError] = useState('')

  const prepare = ({ type, grade }, available, order) =>
    setDraft({
      type, grade, available, order,
      name: '', form: 'clasificado', kg: order ? String(order.kg).replace('.', ',') : '', price: '', text: '', photo: '',
    })

  const save = async (form) => {
    const ok = await run(
      () => createLot(form),
      (lot) => `${lot.codigo} guardado. Sube su certificado para ${form.order ? 'poder despacharlo' : 'ponerlo a la venta'}.`,
    )
    if (ok) setDraft(undefined)
  }

  return (
    <>
      {draft && <Product form={draft} setForm={setDraft} onCancel={() => setDraft(undefined)} onSave={save} />}
      <div className="ges-columns">
        <section className="com-card">
          <h2>Material clasificado sin vender</h2>
          <p className="com-help">Se suma solo con cada saco que recibes.</p>
          <ul className="ges-rows">
            {stock.map((s) => (
              <li key={s.type + s.grade}>
                <span>
                  <strong>{kilos(s.kg)}</strong>
                  {s.type}, Grado {s.grade}
                  {data.entries
                    .filter((e) => e.type === s.type && e.grade === s.grade)
                    .slice(0, 3)
                    .map((e, i) => (
                      <small key={i}>
                        {kilos(e.kg)} de {e.person}
                        {e.bag && `, saco ${e.bag}`} · {e.date}
                      </small>
                    ))}
                </span>
                <button
                  type="button"
                  className="ges-btn ges-btn--line"
                  aria-label={`Cargar producto de ${s.type}, Grado ${s.grade}`}
                  onClick={() => prepare(s, s.kg)}
                >
                  Cargar producto
                </button>
              </li>
            ))}
          </ul>
          {!stock.length && <p className="com-help">No hay material por ahora. Aparece aquí cuando recibes un saco.</p>}
        </section>

        <section className="com-card">
          <h2>Pedidos de empresas</h2>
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
                      aria-label={`Armar pedido para ${o.company}, ${o.type}`}
                      onClick={() => prepare(o, available, o)}
                    >
                      Armar pedido
                    </button>
                  )}
                </li>
              )
            })}
          </ul>
        </section>
      </div>

      <section className="com-card">
        <h2>Productos por lote</h2>
        <p className="com-help">Las empresas solo ven los lotes que tienen certificado.</p>
        <p className="com-error" role="alert">
          {error}
        </p>
        {!lots.length && <p className="com-help">Todavía no has cargado productos.</p>}
        <ul className="cen-list">
          {lots.map((l) => (
            <li key={l.id}>
              <span>
                <b>
                  HV-{l.id} · {l.name || `${l.type}, Grado ${l.grade}`}
                </b>
                {kilos(l.kg)} de {l.type}, Grado {l.grade} · {presentaciones[l.form]}
                <small>
                  {[l.price != null ? `${pesos(l.price)} por kilo` : 'Precio a convenir', l.certificate && `Certificado ${l.certificate}`, l.company]
                    .filter(Boolean)
                    .join(' · ')}
                </small>
              </span>
              <span className="cen-row">
                <span className={`com-status ${lotStatus[l.state][1]}`}>{lotStatus[l.state][0]}</span>
                {!l.certificate && ['verificado', 'publicado', 'reservado'].includes(l.state) && certifying !== l.id && (
                  <button type="button" className="ges-btn" aria-label={`Subir certificado de HV-${l.id}`} onClick={() => setCertifying(l.id)}>
                    Subir certificado
                  </button>
                )}
                {l.state === 'verificado' && (
                  <button
                    type="button"
                    className="com-link"
                    aria-label={`Deshacer HV-${l.id}`}
                    onClick={() => run(() => undoLot(l), `HV-${l.id} deshecho: sus kilos volvieron al material disponible.`)}
                  >
                    Deshacer
                  </button>
                )}
                {l.state === 'reservado' && l.certificate && (
                  <button
                    type="button"
                    className="ges-btn ges-btn--line"
                    aria-label={`Despachar lote HV-${l.id}`}
                    onClick={() => run(() => dispatchLot(l), `Lote HV-${l.id} despachado a ${l.company}.`)}
                  >
                    Despachar
                  </button>
                )}
                {l.certificate && (
                  <button
                    type="button"
                    className="com-link"
                    onClick={() => openFile(`/lotes/HV-${l.id}/certificado`).catch((e) => setError(e.message))}
                  >
                    Ver certificado
                  </button>
                )}
                <a className="com-link" href={`#lote/HV-${l.id}`} target="_blank" rel="noreferrer">
                  Ficha pública
                </a>
              </span>
              {certifying === l.id && <Certificate lot={l} center={data.center.nombre} run={run} onDone={() => setCertifying(null)} />}
            </li>
          ))}
        </ul>
      </section>
    </>
  )
}
