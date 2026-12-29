import { useEffect, useRef, useState } from 'react'
import { bagHistory, createCodes, setCodeState, trackBag } from '../../data/acopioApi'
import { zones } from '../../data/acopio'
import { dateTime, kilos } from '../../data/formato'
import Icon from '../panel/Icon'
import { Field } from '../panel/Piezas'
import { Etiqueta } from '../panel/Qr'
import Rastro, { trackNames } from '../panel/Rastro'
import { Scanner } from './Piezas'
import TagForm from './Tag'

const kinds = { saco: 'Sacos', carnet: 'Carnets' }
const status = (c) =>
  c.estado === 'danado'
    ? ['Dañado', 'com-status--rechazado']
    : c.estado === 'sin_asignar'
      ? ['Disponible', '']
      : [c.tipo === 'saco' ? 'Afuera' : 'Entregado', 'com-status--recoleccion']

export const tagOf = (c) =>
  [c.persona && ['Reciclador', c.persona], c.destino && ['Va hacia', c.destino], c.desde && ['Salió', dateTime(c.desde)]].filter(Boolean)

export default function Sacos({ data, run, draft, setDraft }) {
  const form = { kind: 'saco', filter: 'Todos', quantity: '10', bag: '', ...draft }
  const set = (change) => setDraft({ ...form, ...change })
  const [sheet, setSheet] = useState([])
  const [bag, setBag] = useState(null)
  const [error, setError] = useState('')
  const [tagging, setTagging] = useState('')
  const [point, setPoint] = useState({ estado: 'en_camino', zona: '', nota: '' })
  const detail = useRef(null)
  const tagBox = useRef(null)

  useEffect(() => {
    if (tagging) tagBox.current?.scrollIntoView({ block: 'center' })
  }, [tagging])

  // La hoja se dibuja primero y luego se abre la ventana de impresión
  useEffect(() => {
    if (sheet.length) window.print()
  }, [sheet])

  // Se vuelve a pedir cuando cambian los datos del panel, así el recorrido queda al día
  useEffect(() => {
    if (!form.bag) return
    let gone = false
    bagHistory(form.bag)
      .then((b) => {
        if (gone) return
        setBag(b)
        setError('')
      })
      .catch((e) => !gone && setError(e.message))
    return () => {
      gone = true
    }
  }, [form.bag, data])

  const codes = data.codes.filter((c) => c.tipo === form.kind)
  const filters = ['Todos', 'Disponible', form.kind === 'saco' ? 'Afuera' : 'Entregado', 'Dañado']
  const shown = codes.filter((c) => form.filter === 'Todos' || status(c)[0] === form.filter)
  const amount = Number(form.quantity)
  const valid = amount >= 1 && amount <= 100
  const open = (code) => {
    set({ bag: code })
    if (window.matchMedia('(max-width: 1199px)').matches) setTimeout(() => detail.current?.scrollIntoView({ block: 'start' }), 50)
  }
  const trip = bag?.codigo === form.bag ? bag.viajes[0] : null
  const outside = trip && !trip.devuelto_en

  return (
    <>
      <div className="ges-columns">
        <section className="com-card cen-stack">
          <h2>Consultar un saco</h2>
          <Scanner
            label="Código del saco"
            placeholder="CTG-SAC-014"
            listLabel="Sacos que están afuera"
            options={data.codes.filter((c) => c.tipo === 'saco' && c.destino).map((c) => ({ code: c.codigo, text: c.persona }))}
            onCode={(code) => {
              if (!data.codes.some((c) => c.tipo === 'saco' && c.codigo === code)) return 'Ese saco no está en tu inventario.'
              open(code)
            }}
          />
        </section>
        <form
          className="com-card cen-stack"
          onSubmit={(e) => {
            e.preventDefault()
            if (valid)
              run(
                async () => {
                  const created = await createCodes(form.kind, amount)
                  setSheet(created.map((codigo) => ({ codigo, tipo: form.kind })))
                  return created
                },
                (created) => `${created.length} códigos creados.`,
              )
          }}
        >
          <h2>Crear códigos nuevos</h2>
          <div className="ges-pair ges-pair--even">
            <Field label="Para">
              <select value={form.kind} onChange={(e) => set({ kind: e.target.value, filter: 'Todos' })}>
                <option value="saco">Sacos</option>
                <option value="carnet">Carnets de recicladores</option>
              </select>
            </Field>
            <Field label="Cantidad" digits maxLength={3} value={form.quantity} onValue={(quantity) => set({ quantity })} />
          </div>
          <p className={valid ? 'com-help' : 'com-error'}>
            {valid ? 'Cada código es único y no se repite en ningún centro.' : 'Escribe una cantidad de 1 a 100.'}
          </p>
          <button type="submit" className="ges-btn" disabled={!valid}>
            <Icon name="print" size={18} /> Crear e imprimir
          </button>
        </form>
      </div>

      {form.bag && (
        <section className="com-card cen-stack" ref={detail}>
          <h2>Saco {form.bag}</h2>
          {error && (
            <p className="com-error" role="alert">
              {error}
            </p>
          )}
          {bag?.codigo === form.bag && !trip && <p className="com-help">Este saco todavía no ha salido.</p>}
          {trip && (
            <div className="ges-columns">
              <div className="cen-stack">
                <p>
                  <b>{outside ? 'Lo tiene' : 'El último en llevarlo fue'} {trip.reciclador}</b>
                </p>
                <Rastro trip={trip} />
              </div>
              <div className="cen-stack">
                {outside && (
                  <form
                    className="cen-stack"
                    onSubmit={async (e) => {
                      e.preventDefault()
                      const zona_id = zones.find((z) => z.name === point.zona)?.id ?? null
                      const ok = await run(
                        () => trackBag(form.bag, { estado: point.estado, zona_id, nota: point.nota || null }),
                        'Punto agregado al recorrido.',
                      )
                      if (ok) setPoint({ ...point, nota: '' })
                    }}
                  >
                    <h3>Agregar un punto del recorrido</h3>
                    <div className="ges-pair ges-pair--even">
                      <Field label="Qué pasó">
                        <select value={point.estado} onChange={(e) => setPoint({ ...point, estado: e.target.value })}>
                          {Object.entries(trackNames).map(([id, name]) => (
                            <option key={id} value={id}>
                              {name}
                            </option>
                          ))}
                        </select>
                      </Field>
                      <Field label="Dónde">
                        <select value={point.zona} onChange={(e) => setPoint({ ...point, zona: e.target.value })}>
                          <option value="">Sin zona</option>
                          {zones.map((z) => (
                            <option key={z.id}>{z.name}</option>
                          ))}
                        </select>
                      </Field>
                    </div>
                    <Field label="Nota" note="Opcional" maxLength={160} value={point.nota} onValue={(nota) => setPoint({ ...point, nota })} />
                    <button type="submit" className="ges-btn ges-btn--line">
                      Agregar punto
                    </button>
                  </form>
                )}
                {bag.viajes.length > 1 && (
                  <>
                    <h3>Viajes anteriores</h3>
                    <ul className="cen-list">
                      {bag.viajes.slice(1).map((v) => (
                        <li key={v.id}>
                          <span>
                            <b>{v.reciclador}</b>
                            <small>
                              {dateTime(v.entregado_en)} · {v.recibido?.lugar ?? v.destino}
                            </small>
                          </span>
                          <span>{v.recibido ? kilos(v.recibido.kg) : 'Sin material'}</span>
                        </li>
                      ))}
                    </ul>
                  </>
                )}
              </div>
            </div>
          )}
        </section>
      )}

      <section className="com-card ges-table-card">
        <h2>Inventario de QR y tags</h2>
        <div className="com-filters" role="group" aria-label="Tipo de código">
          {Object.entries(kinds).map(([id, name]) => (
            <button key={id} type="button" aria-pressed={form.kind === id} onClick={() => set({ kind: id, filter: 'Todos' })}>
              {name} · {data.codes.filter((c) => c.tipo === id).length}
            </button>
          ))}
        </div>
        <div className="com-filters" role="group" aria-label="Filtrar por estado">
          {filters.map((f) => (
            <button key={f} type="button" aria-pressed={form.filter === f} onClick={() => set({ filter: f })}>
              {f} · {f === 'Todos' ? codes.length : codes.filter((c) => status(c)[0] === f).length}
            </button>
          ))}
        </div>
        {tagging && (
          <div className="cen-state cen-stack" ref={tagBox}>
            <b>Tag de {tagging}</b>
            <TagForm key={tagging} code={tagging} tag={data.codes.find((c) => c.codigo === tagging)?.tag} run={run} />
            <button type="button" className="com-link" onClick={() => setTagging('')}>
              Cerrar
            </button>
          </div>
        )}
        <div className="ges-scroll" tabIndex={0} role="region" aria-label="Lista de códigos">
          <table className="ges-table">
            <thead>
              <tr>
                <th scope="col">Código</th>
                <th scope="col">Estado</th>
                <th scope="col">Reciclador</th>
                {form.kind === 'saco' && <th scope="col">Va hacia</th>}
                {form.kind === 'saco' && <th scope="col">Viajes</th>}
                <th scope="col">Tag</th>
                <th scope="col">Acciones</th>
              </tr>
            </thead>
            <tbody>
              {shown.map((c) => (
                <tr key={c.codigo}>
                  <th scope="row">{c.codigo}</th>
                  <td data-label="Estado">
                    <span className={`com-status ${status(c)[1]}`}>{status(c)[0]}</span>
                  </td>
                  <td data-label="Reciclador">{c.persona ?? '—'}</td>
                  {form.kind === 'saco' && (
                    <td data-label="Va hacia">
                      {c.destino ?? '—'}
                      {c.ultimo_punto && (
                        <small className="cen-muted">
                          {' '}
                          {trackNames[c.ultimo_punto.estado]}
                          {c.ultimo_punto.zona && ` en ${c.ultimo_punto.zona}`}
                        </small>
                      )}
                    </td>
                  )}
                  {form.kind === 'saco' && (
                    <td data-label="Viajes">
                      {c.viajes} · {kilos(c.kg)}
                    </td>
                  )}
                  <td data-label="Tag">
                    <button type="button" className="com-link" aria-label={`Tag de ${c.codigo}`} onClick={() => setTagging(c.codigo)}>
                      {c.tag ?? 'Vincular'}
                    </button>
                  </td>
                  <td data-label="Acciones">
                    <span className="cen-row">
                      {c.tipo === 'saco' && c.viajes > 0 && (
                        <button type="button" className="com-link" aria-label={`Ver recorrido de ${c.codigo}`} onClick={() => open(c.codigo)}>
                          Recorrido
                        </button>
                      )}
                      <button type="button" className="com-link" aria-label={`Imprimir ${c.codigo}`} onClick={() => setSheet([c])}>
                        Imprimir
                      </button>
                      {c.estado !== 'asignado' && (
                        <button
                          type="button"
                          className="com-link"
                          onClick={() =>
                            run(
                              () => setCodeState(c.codigo, c.estado === 'danado' ? 'sin_asignar' : 'danado'),
                              `${c.codigo} ${c.estado === 'danado' ? 'está disponible otra vez' : 'marcado como dañado'}.`,
                            )
                          }
                        >
                          {c.estado === 'danado' ? 'Habilitar' : 'Dañado'}
                        </button>
                      )}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {!shown.length && <p className="com-help">No hay códigos aquí.</p>}
        </div>
      </section>

      {/* Solo se ve al imprimir */}
      <div className="ges-sheet ges-sheet--tags" aria-hidden="true">
        {sheet.map((c) => (
          <Etiqueta key={c.codigo} code={c.codigo} lines={tagOf(c)} />
        ))}
      </div>
    </>
  )
}
