import { useEffect, useState } from 'react'
import { destinations, findDestination } from '../../data/acopio'
import { giveBag } from '../../data/acopioApi'
import Icon from '../panel/Icon'
import { Choice, Facts, LevelDot } from '../panel/Piezas'
import { dateTime } from '../../data/formato'
import { Etiqueta } from '../panel/Qr'
import NuevoDestino from './NuevoDestino'
import { Person, Scanner, Steps } from './Piezas'

const empty = { step: 0, person: '', zone: '', bag: '' }

export default function Entregar({ data, run, draft: form = empty, setDraft, openScreen }) {
  const { step, zone, bag } = form
  const [printing, setPrinting] = useState(0)
  const [adding, setAdding] = useState(false)

  useEffect(() => {
    if (printing) window.print()
  }, [printing])

  const person = data.people.find((p) => p.code === form.person)
  const set = (change) => setDraft({ ...form, ...change })

  const readCard = (code) => {
    if (!data.people.some((p) => p.code === code)) return 'Ese carnet no está registrado.'
    set({ person: code })
  }

  const readBag = (code) => {
    if (!data.freeBags.includes(code)) return 'Ese saco no está disponible.'
    set({ bag: code })
  }

  const finish = async () => {
    const ok = await run(() => giveBag(person, bag, findDestination(zone)), `Saco ${bag} entregado a ${person.name}.`)
    // Etiqueta con los datos de esta salida, para pegarla o amarrarla al saco
    if (ok) {
      setDraft({
        ...empty,
        tag: {
          code: bag,
          lines: [
            ['Reciclador', `${person.name} (${person.code})`],
            ['Va hacia', zone],
            ['Salió', dateTime(new Date())],
            ['Centro', data.center.nombre],
          ],
        },
      })
    }
  }

  if (form.tag) {
    return (
      <>
        <section className="com-card cen-stack">
          <h2>Saco {form.tag.code} entregado</h2>
          <Etiqueta {...form.tag} />
          <p className="com-help">
            Ponle esta etiqueta al saco. Al escanearla sabrás de quién es y a dónde iba.
          </p>
          <div className="cen-row">
            <button type="button" className="ges-btn" onClick={() => setPrinting(printing + 1)}>
              <Icon name="print" size={18} /> Imprimir etiqueta
            </button>
            <button type="button" className="ges-btn ges-btn--line" onClick={() => setDraft(undefined)}>
              Entregar otro saco
            </button>
            <button type="button" className="com-link" onClick={() => openScreen('sacos', { bag: form.tag.code })}>
              Ver recorrido
            </button>
          </div>
        </section>
        <div className="ges-sheet ges-sheet--tags" aria-hidden="true">
          <Etiqueta {...form.tag} />
        </div>
      </>
    )
  }

  const ready = [person && !person.bag, zone && findDestination(zone), bag][step]

  return (
    <>
      <Steps names={['Carnet', 'Destino', 'Saco']} step={step} onStep={(s) => set({ step: s })} />
      <div className="ges-columns aco-flow">
        <section className="com-card ges-form">
          {step === 0 && (
            <>
              <h2>¿Quién se lleva el saco?</h2>
              <Scanner
                key="card"
                label="Código del carnet"
                placeholder="ID-REC-102"
                listLabel="¿No trae el carnet?"
                options={data.people.map((p) => ({ code: p.code, text: p.name }))}
                onCode={readCard}
              />
              {person?.bag && (
                <div className="aco-alert" role="alert">
                  <p>
                    <b>{person.name} ya tiene el saco {person.bag.code}</b> desde las {person.bag.since} Debe
                    devolverlo antes de llevarse otro.
                  </p>
                  <button
                    type="button"
                    className="ges-btn ges-btn--line"
                    onClick={() => openScreen('recibir', { bag: person.bag.code })}
                  >
                    Recibir ese saco
                  </button>
                </div>
              )}
            </>
          )}
          {step === 1 && (
            <>
              <h2>¿A dónde va?</h2>
              <div className="aco-two">
                <Choice
                  legend="Destino"
                  name="zone"
                  value={zone}
                  onValue={(value) => set({ zone: value })}
                  options={destinations.map((d) => [
                    d.name,
                    d.name,
                    d.detail,
                    d.level ? <LevelDot level={d.level} /> : <Icon name="pin" />,
                  ])}
                />
              </div>
              {adding ? (
                <NuevoDestino
                  run={run}
                  onCancel={() => setAdding(false)}
                  onCreated={(name) => {
                    set({ zone: name })
                    setAdding(false)
                  }}
                />
              ) : (
                <button type="button" className="ges-btn ges-btn--line" onClick={() => setAdding(true)}>
                  <Icon name="plus" size={18} /> Agregar otro destino
                </button>
              )}
              <p className="com-help">
                El nivel, el bono y los precios se cambian en{' '}
                <a className="com-link" href="#acopio/precios">
                  Precios y zonas
                </a>
                .
              </p>
            </>
          )}
          {step === 2 && (
            <>
              <h2>¿Qué saco le entregas?</h2>
              <Scanner
                key="bag"
                label="Código del saco vacío"
                placeholder={data.freeBags[0] ?? 'CTG-SAC-015'}
                listLabel="Sacos en reserva"
                options={data.freeBags.map((code) => ({ code }))}
                onCode={readBag}
              />
            </>
          )}
          <div className="aco-actions">
            {step > 0 && (
              <button type="button" className="ges-btn ges-btn--line" onClick={() => set({ step: step - 1 })}>
                Atrás
              </button>
            )}
            <button
              type="button"
              className="ges-btn"
              disabled={!ready}
              onClick={step === 2 ? finish : () => set({ step: step + 1 })}
            >
              {step === 2 ? 'Entregar saco' : 'Continuar'}
            </button>
          </div>
        </section>

        <section className="com-card aco-side">
          <h2>Esta entrega</h2>
          {person ? <Person person={person} /> : <p className="com-help">Lee el carnet para empezar.</p>}
          <Facts
            items={[
              ['Destino', zone || 'Por elegir'],
              ['Saco', bag || 'Por leer'],
            ]}
          />
        </section>
      </div>
    </>
  )
}
