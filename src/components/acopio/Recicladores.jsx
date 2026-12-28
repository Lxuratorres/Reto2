import { useState } from 'react'
import { benefitGoals, benefitIds, readyBenefits } from '../../data/acopio'
import { giveBenefit, registerPerson } from '../../data/acopioApi'
import { kilos } from '../../data/formato'
import Icon from '../panel/Icon'
import { Facts, Field, PhotoField, Progress } from '../panel/Piezas'
import { Person, Scanner } from './Piezas'

const empty = { name: '', photo: '', doc: '', phone: '', code: '' }
// Sin tildes ni mayúsculas, para buscar
const plain = (text) => text.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()

function Register({ data, form, setForm, onCancel, onSave }) {
  const [error, setError] = useState('')
  const set = (key) => (value) => setForm({ ...form, [key]: value })
  const missing = [!form.name.trim() && 'el nombre', !form.code && 'el carnet'].filter(Boolean)

  const readCard = (code) => {
    if (!data.freeCards.includes(code)) return 'Ese carnet no está en la reserva.'
    set('code')(code)
  }

  return (
    <form
      className="com-card ges-form"
      onSubmit={(e) => {
        e.preventDefault()
        if (!missing.length) onSave()
      }}
    >
      <h2>Registrar reciclador</h2>
      <Field label="Nombre o apodo" value={form.name} onValue={set('name')} maxLength={60} placeholder="Ej.: María o La Mona" />
      <div className="ges-pair ges-pair--even">
        <Field label="Cédula" note="Opcional" digits value={form.doc} onValue={set('doc')} maxLength={10} placeholder="Se puede después" />
        <Field label="Celular de un familiar" note="Opcional" digits value={form.phone} onValue={set('phone')} maxLength={10} placeholder="3001234567" />
      </div>
      <PhotoField label="Foto del rostro" value={form.photo} onValue={set('photo')} onError={setError} />
      <p className="com-error" role="alert">
        {error}
      </p>
      {form.code ? (
        <p className="aco-linked">
          <Icon name="check" size={18} /> Carnet {form.code}
          <button type="button" className="com-link" onClick={() => set('code')('')}>
            Cambiar
          </button>
        </p>
      ) : (
        <Scanner
          label="Código del carnet nuevo"
          placeholder={data.freeCards[0] ?? 'ID-REC-201'}
          listLabel="Carnets en reserva"
          options={data.freeCards.map((code) => ({ code }))}
          onCode={readCard}
        />
      )}
      <div className="ges-submit ges-submit--end">
        <p className="com-help" role="status">
          {missing.length ? `Falta: ${missing.join(' y ')}` : 'Listo para guardar'}
        </p>
        <button type="button" className="ges-btn ges-btn--line" onClick={onCancel}>
          Cancelar
        </button>
        <button type="submit" className="ges-btn" disabled={missing.length > 0}>
          Registrar
        </button>
      </div>
    </form>
  )
}

function Profile({ person, openScreen, onGive }) {
  return (
    <section className="com-card aco-profile">
      <Person person={person} detail={[person.nick, person.code].filter(Boolean).join(' · ')} />
      <Facts
        items={[
          ['Grupo', person.group || 'Sin grupo'],
          ['Saco', person.bag ? `${person.bag.code}, desde las ${person.bag.since}` : 'No tiene'],
        ]}
      />
      <button
        type="button"
        className="ges-btn ges-btn--line"
        onClick={() =>
          person.bag
            ? openScreen('recibir', { bag: person.bag.code })
            : openScreen('entregar', { step: 1, person: person.code, zone: '', bag: '' })
        }
      >
        {person.bag ? 'Recibir su saco' : 'Entregarle un saco'}
      </button>
      <h3>Beneficios</h3>
      {!Object.keys(benefitGoals).length && <p className="com-help">No hay beneficios activos por ahora.</p>}
      <ul className="ges-progress">
        {Object.entries(benefitGoals).map(([name, goal]) => (
          <Progress key={name} name={name} value={person.progress[name] ?? 0} goal={goal} />
        ))}
      </ul>
      {readyBenefits(person).map((name) => (
        <button key={name} type="button" className="ges-btn" onClick={() => onGive(name)}>
          <Icon name="gift" size={18} /> Entregar {name.toLowerCase()}
        </button>
      ))}
      <h3>Últimas entregas</h3>
      {person.deliveries.length ? (
        <ul className="aco-deliveries">
          {person.deliveries.slice(0, 5).map(([date, type, kg], i) => (
            <li key={`${date}-${type}-${i}`}>
              <b>{date}</b>
              <span>{type}</span>
              <span>{kilos(kg)}</span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="com-help">Todavía no ha traído material.</p>
      )}
    </section>
  )
}

export default function Recicladores({ data, run, draft, setDraft, openScreen }) {
  const [search, setSearch] = useState('')
  const [selected, setSelected] = useState(data.people[0]?.code)
  const person = data.people.find((p) => p.code === selected) ?? data.people[0]
  const found = data.people.filter((p) => plain(`${p.name} ${p.nick} ${p.code}`).includes(plain(search.trim())))

  const register = async () => {
    const { code } = draft
    const ok = await run(() => registerPerson(draft), `${draft.name.trim()} quedó con el carnet ${code}.`)
    if (!ok) return
    setSelected(code)
    setDraft(undefined)
  }

  return (
    <div className="ges-columns">
      <section className="com-card aco-people">
        <div className="aco-bar">
          <label className="aco-search">
            <Icon name="search" size={18} />
            <input
              type="search"
              value={search}
              placeholder="Nombre, apodo o carnet"
              aria-label="Buscar reciclador"
              onChange={(e) => setSearch(e.target.value)}
            />
          </label>
          <button type="button" className="ges-btn" disabled={Boolean(draft)} onClick={() => setDraft(empty)}>
            <Icon name="plus" size={18} /> Registrar
          </button>
        </div>
        <ul className="ges-list">
          {found.map((p) => (
            <li key={p.code}>
              <button
                type="button"
                aria-pressed={!draft && p === person}
                onClick={() => {
                  setSelected(p.code)
                  setDraft(undefined)
                }}
              >
                <Person person={p} />
                {p.bag && <span className="com-status">Con saco</span>}
              </button>
            </li>
          ))}
        </ul>
        {!found.length && <p className="com-help">No encontramos a nadie con “{search.trim()}”.</p>}
      </section>

      {draft ? (
        <Register data={data} form={draft} setForm={setDraft} onCancel={() => setDraft(undefined)} onSave={register} />
      ) : person ? (
        <Profile
          person={person}
          openScreen={openScreen}
          onGive={(name) => run(() => giveBenefit(person, benefitIds[name]), `${name} entregado a ${person.name}.`)}
        />
      ) : (
        <section className="com-card">
          <p className="com-help">Todavía no hay recicladores. Registra al primero con su carnet.</p>
        </section>
      )}
    </div>
  )
}
