import { allZones, groups, kilos, shortDate, sponsors, today, zoneOptions } from '../../data/empresa'
import Icon from '../panel/Icon'
import { Chips, Field, Options } from '../panel/Piezas'

const empty = {
  name: '',
  goal: '',
  start: '',
  end: '',
  zone: allZones,
  open: true,
  max: '',
  groups: [],
  perPerson: true,
  prize: '',
  slots: '',
  sponsors: [],
}

// Avance de cada grupo hacia la meta del reto
export function Groups({ challenge: { groups: list, goal } }) {
  if (!list.length) return <p className="com-help">Todavía no hay grupos inscritos.</p>
  return (
    <ul className="emp-groups">
      {list.map((g) => (
        <li key={g.name}>
          <p>
            <b>{g.name}</b>
            <span>{g.invited ? 'Invitado' : `${g.kg} de ${kilos(goal)}`}</span>
          </p>
          <div aria-hidden="true">
            <i style={{ width: `${Math.min(100, (g.kg / goal) * 100)}%` }} />
          </div>
          <small>{groups[g.name]} participantes</small>
        </li>
      ))}
    </ul>
  )
}

function Choice({ legend, name, value, onValue, options }) {
  return (
    <fieldset className="emp-choice">
      <legend className="visually-hidden">{legend}</legend>
      {options.map(([option, title, detail]) => (
        <label key={title}>
          <input type="radio" name={name} checked={value === option} onChange={() => onValue(option)} />
          <span>
            <b>{title}</b>
            {detail}
          </span>
        </label>
      ))}
    </fieldset>
  )
}

function Step({ number, title, children }) {
  return (
    <section className="com-card com-step emp-step">
      <div className="com-step-head">
        <span className="com-num">{number}</span>
        <h2>{title}</h2>
      </div>
      {children}
    </section>
  )
}

function NewChallenge({ form, setForm, onCancel, onPublish }) {
  const set = (key) => (value) => setForm({ ...form, [key]: value })
  const wrongDates =
    form.end && form.end < today()
      ? 'La fecha final ya pasó.'
      : form.start && form.end && form.end <= form.start && 'El reto debe terminar después de empezar.'
  const missing = [
    !form.name.trim() && 'el nombre',
    !(Number(form.goal) > 0) && 'la meta',
    !(form.start && form.end) && 'las fechas',
    !form.open && !form.groups.length && 'los grupos',
    !form.prize.trim() && 'el premio',
    !(Number(form.slots) > 0) && 'los cupos',
  ].filter(Boolean)

  const onSubmit = (e) => {
    e.preventDefault()
    if (!missing.length && !wrongDates) onPublish()
  }

  return (
    <form className="com-report" onSubmit={onSubmit}>
      <div className="com-steps">
        <Step number={1} title="El reto">
          <Field label="Nombre" value={form.name} onValue={set('name')} maxLength={50} placeholder="Ej.: Costa limpia" />
          <Field label="Meta por grupo, en kilos" digits value={form.goal} onValue={set('goal')} maxLength={6} placeholder="1000" />
          <div className="emp-dates">
            <Field label="Empieza" type="date" value={form.start} onValue={set('start')} />
            <Field label="Termina" type="date" min={form.start || today()} value={form.end} onValue={set('end')} />
          </div>
          <Field label="Zona">
            <Options value={form.zone} onValue={set('zone')} options={zoneOptions} />
          </Field>
        </Step>

        <Step number={2} title="Quién participa">
          <Choice
            legend="Quién puede participar"
            name="open"
            value={form.open}
            onValue={set('open')}
            options={[
              [true, 'Todos los grupos', 'Se inscribe quien quiera'],
              [false, 'Solo los que elijas', 'Les llega una invitación'],
            ]}
          />
          {form.open ? (
            <Field label="Máximo de grupos" note="Opcional" digits value={form.max} onValue={set('max')} maxLength={3} placeholder="Sin límite" />
          ) : (
            <Chips legend="Grupos invitados" options={Object.keys(groups)} value={form.groups} onValue={set('groups')} />
          )}
        </Step>

        <Step number={3} title="El premio">
          <Choice
            legend="Tipo de premio"
            name="perPerson"
            value={form.perPerson}
            onValue={set('perPerson')}
            options={[
              [true, 'Uno para cada persona', 'Como un mercado'],
              [false, 'Uno para todo el grupo', 'Como un punto de wifi'],
            ]}
          />
          <div className="ges-pair">
            <Field label="¿Cuál es?" value={form.prize} onValue={set('prize')} maxLength={60} placeholder="Mercado básico" />
            <Field label="Cupos" digits value={form.slots} onValue={set('slots')} maxLength={4} placeholder="30" />
          </div>
          <Chips legend="Empresas que aportan contigo" note="Opcional" options={sponsors} value={form.sponsors} onValue={set('sponsors')} />
        </Step>
      </div>

      <div className="com-card ges-submit emp-publish">
        <p className={wrongDates ? 'com-error' : 'com-help'} role="status">
          {wrongDates || (missing.length ? `Falta: ${missing.join(', ')}` : 'Listo para publicar')}
        </p>
        <button type="button" className="ges-btn ges-btn--line" onClick={onCancel}>
          Cancelar
        </button>
        <button type="submit" className="ges-btn" disabled={missing.length > 0 || Boolean(wrongDates)}>
          Publicar reto
        </button>
      </div>
    </form>
  )
}

export default function Retos({ data, save, draft, setDraft }) {
  if (draft) {
    const publish = () => {
      const challenge = {
        ...draft,
        id: Date.now(),
        name: draft.name.trim(),
        prize: draft.prize.trim(),
        goal: Number(draft.goal),
        slots: Number(draft.slots),
        max: Number(draft.max) || null,
        groups: draft.open ? [] : draft.groups.map((name) => ({ name, kg: 0, invited: true })),
      }
      save({ ...data, challenges: [challenge, ...data.challenges] }, `Reto ${challenge.name} publicado.`, true)
      setDraft(undefined)
    }
    return <NewChallenge form={draft} setForm={setDraft} onCancel={() => setDraft(undefined)} onPublish={publish} />
  }

  return (
    <>
      <div className="emp-bar">
        <h2>{data.challenges.length} retos publicados</h2>
        <button type="button" className="ges-btn" onClick={() => setDraft(empty)}>
          <Icon name="plus" size={18} /> Crear reto
        </button>
      </div>
      <ul className="emp-challenges">
        {data.challenges.map((c) => (
          <li key={c.id} className="com-card">
            <h2>{c.name}</h2>
            <p className="com-help">
              {shortDate(c.start)} a {shortDate(c.end)} · {c.zone}
              {c.max ? ` · Máximo ${c.max} grupos` : ''}
            </p>
            <p className="emp-prize">
              <Icon name="gift" size={18} />
              <span>
                <b>{c.prize}</b> {c.perPerson ? 'para cada persona' : 'para todo el grupo'}
                {c.sponsors.length > 0 && `, con ${c.sponsors.join(' y ')}`}
              </span>
            </p>
            <Groups challenge={c} />
          </li>
        ))}
      </ul>
    </>
  )
}
