import { useState } from 'react'
import { materials } from '../../data/admin'
import { benefitGoals, benefitIds, challengeGoals, findDestination, origins, settle, zones } from '../../data/acopio'
import { receiveBag } from '../../data/acopioApi'
import { dateTime, kilos, pesos } from '../../data/formato'
import Icon from '../panel/Icon'
import { trackNames } from '../panel/Rastro'
import { Choice, Facts, Field, Options, PhotoField, Progress } from '../panel/Piezas'
import { Person, Scanner, Steps } from './Piezas'

const newLine = (type) => ({ id: crypto.randomUUID(), type, kg: '', ok: true })

const empty = { step: 0, bag: '', origin: '', grade: '', lines: [], photo: '', benefits: [], place: '' }
const toNumber = (kg) => Number(String(kg).replace(',', '.')) || 0

function Line({ line, number, onChange, onRemove }) {
  const set = (change) => onChange({ ...line, ...change })
  const step = (n) => set({ kg: String(Math.max(0, toNumber(line.kg) + n)).replace('.', ',') })
  return (
    <li className={line.ok ? undefined : 'rejected'}>
      <label className="com-field">
        <span>Plástico {number}</span>
        <Options value={line.type} onValue={(type) => set({ type })} options={materials} />
      </label>
      <div className="aco-weight">
        <button type="button" aria-label={`Quitar un kilo al plástico ${number}`} onClick={() => step(-1)}>
          <Icon name="minus" size={16} />
        </button>
        <label className="com-field">
          <span>Kilos</span>
          <input
            type="text"
            inputMode="decimal"
            value={line.kg}
            maxLength={5}
            placeholder="0"
            onChange={(e) => {
              // Un solo decimal, con coma o punto
              if (/^\d*[.,]?\d?$/.test(e.target.value)) set({ kg: e.target.value })
            }}
          />
        </label>
        <button type="button" aria-label={`Sumar un kilo al plástico ${number}`} onClick={() => step(1)}>
          <Icon name="plus" size={16} />
        </button>
      </div>
      <div className="aco-verdict" role="group" aria-label={`Decisión del plástico ${number}`}>
        <button type="button" aria-pressed={line.ok} onClick={() => set({ ok: true })}>
          Aceptar
        </button>
        <button type="button" aria-pressed={!line.ok} onClick={() => set({ ok: false })}>
          Rechazar
        </button>
      </div>
      {onRemove && (
        <button type="button" className="aco-remove" aria-label={`Borrar el plástico ${number}`} onClick={onRemove}>
          <Icon name="close" size={16} />
        </button>
      )}
    </li>
  )
}

export default function Recibir({ data, run, draft, setDraft }) {
  const form = { ...empty, ...draft }
  const { step, origin, grade, lines, benefits } = form
  const [photoError, setPhotoError] = useState('')
  const set = (change) => setDraft({ ...form, ...change })

  const person = data.people.find((p) => p.bag && p.bag.code === form.bag)
  const going = person?.bag.zone
  // Dónde se recolectó de verdad: por defecto, el destino con el que salió
  const zone = form.place || going
  const isZone = zones.some((z) => z.name === going)
  const code = data.codes.find((c) => c.codigo === form.bag)
  const weighed = lines.map((l) => ({ ...l, kg: toNumber(l.kg) }))
  const bill = settle({ lines: weighed, grade: grade || 'B' }, zone)
  const group = data.groups.find((g) => g.name === person?.group)

  const readBag = (code) => {
    if (!data.people.some((p) => p.bag?.code === code)) return 'Ese saco no está entregado a nadie.'
    setDraft({ ...empty, bag: code })
  }

  const chooseOrigin = (name) => set({ origin: name, grade: origins.find((o) => o.name === name).grade })

  const next = () => {
    if (step === 0 && !origin) {
      // Se propone el origen según el destino con el que salió
      // Si salió hacia un punto limpio que ya no está en la lista, viene de un hotel o comercio
      const name = findDestination(zone)?.origin ?? 'Hotel'
      return set({ step: 1, origin: name, grade: origins.find((o) => o.name === name).grade })
    }
    if (step === 1 && !lines.length) return set({ step: 2, lines: [newLine(materials[0])] })
    set({ step: step + 1 })
  }

  const finish = async () => {
    const name = person.name
    const ok = await run(
      () =>
        receiveBag(
          { ...form, grade: grade || 'B', lines: weighed, zoneId: zone !== going && zones.find((z) => z.name === zone)?.id },
          benefits.map((b) => benefitIds[b]),
        ),
      (receipt) =>
        receipt.total_pagado
          ? `Pagaste ${pesos(receipt.total_pagado)} a ${name}. Se sumaron ${kilos(receipt.kg_aceptados)} al material sin vender.${receipt.retos_cumplidos.length ? ` ¡Su grupo cumplió el reto ${receipt.retos_cumplidos.join(', ')}!` : ''}`
          : `Saco ${form.bag} devuelto, sin pago.`,
    )
    if (ok) setDraft(undefined)
  }

  const ready = [person, origin, weighed.length > 0 && weighed.every((l) => l.kg > 0), true][step]
  const natural = origins.find((o) => o.name === origin)?.grade

  // Avance de cada beneficio contando este saco
  const progress = person
    ? Object.entries(benefitGoals).map(([name, goal]) => ({ name, goal, value: (person.progress[name] ?? 0) + bill.kg }))
    : []
  const won = progress.filter((b) => b.value >= b.goal)

  return (
    <>
      <Steps names={['Saco', 'Origen', 'Pesar', 'Pagar']} step={step} onStep={(s) => set({ step: s })} />
      <div className="ges-columns aco-flow">
        <section className="com-card ges-form">
          {step === 0 && (
            <>
              <h2>¿Qué saco llegó?</h2>
              <Scanner
                label="Código del saco"
                placeholder="CTG-SAC-014"
                listLabel="Sacos que están fuera"
                options={data.people.filter((p) => p.bag).map((p) => ({ code: p.bag.code, text: p.name }))}
                onCode={readBag}
              />
              {person && (
                <div className="cen-state">
                  <b>Comprueba que coincida con la etiqueta</b>
                  <Facts
                    items={[
                      ['Reciclador', `${person.name} (${person.code})`],
                      ['Iba hacia', going],
                      code?.desde && ['Salió', dateTime(code.desde)],
                      code?.ultimo_punto && [
                        'Último punto',
                        `${trackNames[code.ultimo_punto.estado]}${code.ultimo_punto.zona ? ` en ${code.ultimo_punto.zona}` : ''}`,
                      ],
                    ].filter(Boolean)}
                  />
                </div>
              )}
            </>
          )}
          {step === 1 && (
            <>
              <h2>¿De dónde viene el material?</h2>
              {isZone && (
                <Field label="Lugar donde lo recolectó">
                  <select
                    value={zone}
                    onChange={(e) => {
                      const name = findDestination(e.target.value).origin
                      set({ place: e.target.value, origin: name, grade: origins.find((o) => o.name === name).grade })
                    }}
                  >
                    {zones.map((z) => (
                      <option key={z.id}>{z.name}</option>
                    ))}
                  </select>
                </Field>
              )}
              <div className="aco-two">
                <Choice
                  legend="Origen del material"
                  name="origin"
                  value={origin}
                  onValue={chooseOrigin}
                  options={origins.map((o) => [o.name, o.name, `Grado ${o.grade}`])}
                />
              </div>
              {natural === 'A' ? (
                <label className="aco-check">
                  <input
                    type="checkbox"
                    checked={grade === 'B'}
                    onChange={(e) => set({ grade: e.target.checked ? 'B' : 'A' })}
                  />
                  <span>
                    <b>Llegó sucio</b>
                    Baja de Grado A a Grado B
                  </span>
                </label>
              ) : (
                <p className="com-help">Solo el material de hoteles y comercios puede ser Grado A.</p>
              )}
            </>
          )}
          {step === 2 && (
            <>
              <h2>Separa y pesa cada plástico</h2>
              <ul className="aco-lines">
                {lines.map((line, i) => (
                  <Line
                    key={line.id}
                    line={line}
                    number={i + 1}
                    onChange={(changed) => set({ lines: lines.map((l) => (l === line ? changed : l)) })}
                    onRemove={lines.length > 1 ? () => set({ lines: lines.filter((l) => l !== line) }) : null}
                  />
                ))}
              </ul>
              <div className="ges-pair ges-pair--even">
                <button
                  type="button"
                  className="ges-btn ges-btn--line"
                  disabled={lines.length >= materials.length}
                  onClick={() =>
                    set({ lines: [...lines, newLine(materials.find((m) => !lines.some((l) => l.type === m)) ?? materials[0])] })
                  }
                >
                  <Icon name="plus" size={18} /> Otro plástico
                </button>
                <PhotoField
                  label="Foto de la báscula"
                  value={form.photo}
                  onValue={(photo) => set({ photo })}
                  onError={setPhotoError}
                />
              </div>
              <p className="com-error" role="alert">
                {photoError}
              </p>
            </>
          )}
          {step === 3 && (
            <>
              <h2>Paga en efectivo</h2>
              {bill.accepted.length > 0 && (
                <table className="ges-table aco-bill">
                  <thead>
                    <tr>
                      <th scope="col">Plástico</th>
                      <th scope="col">Kilos</th>
                      <th scope="col">Precio por kg</th>
                      <th scope="col">Valor</th>
                    </tr>
                  </thead>
                  <tbody>
                    {bill.accepted.map((l) => (
                      <tr key={l.id}>
                        <th scope="row">
                          {l.type}, Grado {grade}
                        </th>
                        <td data-label="Kilos">{l.kg.toLocaleString('es-CO')}</td>
                        <td data-label="Precio por kg">{pesos(l.price)}</td>
                        <td data-label="Valor">{pesos(l.subtotal)}</td>
                      </tr>
                    ))}
                    {bill.bonus > 0 && (
                      <tr>
                        <th scope="row">Bono de zona</th>
                        <td data-label="Kilos">{bill.kg.toLocaleString('es-CO')}</td>
                        <td data-label="Precio por kg">{pesos(bill.zoneBonus)}</td>
                        <td data-label="Valor">{pesos(bill.bonus)}</td>
                      </tr>
                    )}
                  </tbody>
                </table>
              )}
              {bill.rejected > 0 && <p className="com-help">Rechazado, sin pago: {kilos(bill.rejected)}</p>}
              <p className="com-help">
                ¿Cambió el precio?{' '}
                <a className="com-link" href="#acopio/precios">
                  Ajústalo en Precios y zonas
                </a>{' '}
                y vuelve: este saco queda como lo dejaste.
              </p>
              <p className="aco-total">
                <span>Total a pagar</span>
                <strong>{pesos(bill.total)}</strong>
              </p>
              {won.map(({ name }) => (
                <label key={name} className="aco-check">
                  <input
                    type="checkbox"
                    checked={benefits.includes(name)}
                    onChange={() =>
                      set({ benefits: benefits.includes(name) ? benefits.filter((b) => b !== name) : [...benefits, name] })
                    }
                  />
                  <span>
                    <b>Se ganó: {name}</b>
                    Márcalo si se lo entregas ahora
                  </span>
                </label>
              ))}
            </>
          )}
          <div className="aco-actions">
            {step > 0 && (
              <button type="button" className="ges-btn ges-btn--line" onClick={() => set({ step: step - 1, benefits: [] })}>
                Atrás
              </button>
            )}
            <button type="button" className="ges-btn" disabled={!ready} onClick={step === 3 ? finish : next}>
              {step === 0 ? 'Coincide, continuar' : step < 3 ? 'Continuar' : bill.total ? 'Ya pagué' : 'Registrar devolución'}
            </button>
          </div>
        </section>

        <section className="com-card aco-side">
          <h2>Este saco</h2>
          {person ? (
            <>
              <Person person={person} />
              <Facts
                items={[
                  ['Saco', person.bag.code],
                  ['Salió hacia', going],
                  step > 0 && isZone && ['Recolectado en', zone],
                  step > 0 && ['Origen', `${origin}, Grado ${grade}`],
                  step > 1 && ['Aceptado', kilos(bill.kg)],
                ].filter(Boolean)}
              />
              {step > 1 && (
                <>
                  <h3>Con este saco llega a</h3>
                  <ul className="ges-progress">
                    {progress.map((b) => (
                      <Progress key={b.name} {...b} />
                    ))}
                    {group?.challenge && (
                      <Progress
                        name={`Reto ${group.challenge}`}
                        value={group.kg + bill.kg}
                        goal={challengeGoals[group.challenge] ?? group.kg + bill.kg}
                        detail={`Con su grupo, ${group.name}`}
                      />
                    )}
                  </ul>
                </>
              )}
            </>
          ) : (
            <p className="com-help">Lee el saco para saber de quién es.</p>
          )}
        </section>
      </div>
    </>
  )
}
