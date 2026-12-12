import { useState } from 'react'
import { challengeGoals, challengeIds, groupTypes, zones } from '../../data/acopio'
import { changeGroup, createGroup, joinChallenge } from '../../data/acopioApi'
import { kilos } from '../../data/formato'
import Icon from '../panel/Icon'
import { Field, Options, Progress } from '../panel/Piezas'
import { Person } from './Piezas'

const noZone = 'Sin zona fija'
const empty = { name: '', type: groupTypes[0], zone: noZone }
const same = (a, b) => a.localeCompare(b, 'es', { sensitivity: 'base' }) === 0

function NewGroup({ data, form, setForm, onCancel, onSave }) {
  const set = (key) => (value) => setForm({ ...form, [key]: value })
  const name = form.name.trim()
  const taken = data.groups.some((g) => same(g.name, name))
  return (
    <form
      className="com-card ges-form"
      onSubmit={(e) => {
        e.preventDefault()
        if (name && !taken) onSave(name)
      }}
    >
      <h2>Crear grupo</h2>
      <Field label="Nombre" value={form.name} onValue={set('name')} maxLength={50} placeholder="Ej.: Las Palmeras" />
      <Field label="Tipo">
        <Options value={form.type} onValue={set('type')} options={groupTypes} />
      </Field>
      <Field label="Zona" note="Opcional">
        <Options value={form.zone} onValue={set('zone')} options={[noZone, ...zones.map((z) => z.name)]} />
      </Field>
      <div className="ges-submit ges-submit--end">
        <p className={taken ? 'com-error' : 'com-help'} role="status">
          {taken ? 'Ya hay un grupo con ese nombre.' : name ? 'Listo para crear' : 'Falta: el nombre'}
        </p>
        <button type="button" className="ges-btn ges-btn--line" onClick={onCancel}>
          Cancelar
        </button>
        <button type="submit" className="ges-btn" disabled={!name || taken}>
          Crear grupo
        </button>
      </div>
    </form>
  )
}

function GroupDetail({ group, data, run }) {
  const members = data.people.filter((p) => p.group === group.name)
  const others = data.people.filter((p) => p.group !== group.name)
  const unlisted = Math.max(0, group.members - members.length)

  const add = (code) => {
    const person = others.find((p) => p.code === code)
    const from = person.group ? ` Salió de ${person.group}.` : ''
    run(() => changeGroup(person, group.id), `${person.name} entró a ${group.name}.${from}`)
  }

  return (
    <section className="com-card aco-profile">
      <div>
        <h2>{group.name}</h2>
        <p className="com-help">{[group.type, group.zone].filter(Boolean).join(' · ')}</p>
      </div>

      <h3>Reto</h3>
      {group.challenge ? (
        <ul className="ges-progress">
          <Progress name={group.challenge} value={group.kg} goal={challengeGoals[group.challenge] ?? group.kg} />
        </ul>
      ) : !group.offers.length ? (
        <p className="com-help">No hay retos abiertos para este grupo por ahora.</p>
      ) : (
        <ul className="aco-offers">
          {group.offers.map((name) => [name, challengeGoals[name]]).map(([name, goal]) => (
            <li key={name}>
              <span>
                <b>{name}</b>
                Meta de {kilos(goal)}
              </span>
              <button
                type="button"
                className="ges-btn"
                aria-label={`Inscribir en ${name}`}
                onClick={() => run(() => joinChallenge(group, challengeIds[name]), `${group.name} quedó en el reto ${name}.`)}
              >
                Inscribir
              </button>
            </li>
          ))}
        </ul>
      )}

      <h3>Miembros</h3>
      <Field label="Agregar a una persona">
        <select value="" disabled={!others.length} onChange={(e) => add(e.target.value)}>
          <option value="" disabled>
            Elegir reciclador
          </option>
          {others.map((p) => (
            <option key={p.code} value={p.code}>
              {p.name} · {p.group || 'Sin grupo'}
            </option>
          ))}
        </select>
      </Field>
      <ul className="aco-members">
        {members.map((p) => (
          <li key={p.code}>
            <Person person={p} detail={p.code} />
            <button
              type="button"
              className="com-link"
              aria-label={`Quitar a ${p.name}`}
              onClick={() => run(() => changeGroup(p, null), `${p.name} salió de ${group.name}.`)}
            >
              Quitar
            </button>
          </li>
        ))}
      </ul>
      {unlisted > 0 && (
        <p className="com-help">
          {members.length ? 'Y' : 'Tiene'} {unlisted} {members.length ? 'más' : 'miembros'} registrados en otro acopio.
        </p>
      )}
    </section>
  )
}

export default function Grupos({ data, run, draft, setDraft }) {
  const [selected, setSelected] = useState(data.groups[0]?.name)
  const group = data.groups.find((g) => g.name === selected) ?? data.groups[0]

  const create = async (name) => {
    const zone = draft.zone === noZone ? '' : draft.zone
    const ok = await run(
      () => createGroup({ name, type: draft.type, zone }),
      `Grupo ${name} creado. Ya puedes agregar personas.`,
    )
    if (!ok) return
    setSelected(name)
    setDraft(undefined)
  }

  return (
    <div className="ges-columns">
      <section className="com-card aco-people">
        <div className="aco-bar">
          <h2>{data.groups.length} grupos</h2>
          <button type="button" className="ges-btn" disabled={Boolean(draft)} onClick={() => setDraft(empty)}>
            <Icon name="plus" size={18} /> Crear grupo
          </button>
        </div>
        <ul className="ges-list">
          {data.groups.map((g) => (
            <li key={g.name}>
              <button
                type="button"
                aria-pressed={!draft && g === group}
                onClick={() => {
                  setSelected(g.name)
                  setDraft(undefined)
                }}
              >
                <span className="ges-item">
                  <b>{g.name}</b>
                  <small>
                    {g.type} · {g.members} {g.members === 1 ? 'miembro' : 'miembros'}
                  </small>
                </span>
                <span className={`com-status ${g.challenge ? 'com-status--limpio' : ''}`}>
                  {g.challenge ? `${g.challenge}, ${Math.round((g.kg / (challengeGoals[g.challenge] || g.kg || 1)) * 100)} %` : 'Sin reto'}
                </span>
              </button>
            </li>
          ))}
        </ul>
        <p className="com-help">Los kilos de cada persona cuentan para sus beneficios y para el reto de su grupo.</p>
      </section>

      {draft ? (
        <NewGroup data={data} form={draft} setForm={setDraft} onCancel={() => setDraft(undefined)} onSave={create} />
      ) : group ? (
        <GroupDetail group={group} data={data} run={run} />
      ) : (
        <section className="com-card">
          <p className="com-help">Todavía no hay grupos. Crea el primero.</p>
        </section>
      )}
    </div>
  )
}
