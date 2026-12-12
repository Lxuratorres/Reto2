import { useState } from 'react'
import { materials } from '../../data/admin'
import { kilos, ownAddress } from '../../data/empresa'
import Icon from '../panel/Icon'
import { Chips, Field } from '../panel/Piezas'
import { getSession } from '../panel/session'

const statusClass = { Publicado: '', Asignado: 'recoleccion', Recogido: 'limpio' }

function amount({ kg, bags, status }) {
  if (status === 'Recogido') return `${kilos(kg)} verificados`
  return [kg && `${kilos(kg)} aprox.`, bags && `${bags} ${bags === 1 ? 'bolsa' : 'bolsas'}`].filter(Boolean).join(', ')
}

export default function Material({ data, save, draft, setDraft }) {
  // La empresa de ejemplo ya tiene su dirección; una recién registrada la escribe
  const form = draft ?? { types: [], kg: '', bags: '', place: getSession()?.name ? '' : ownAddress, hours: '', photo: '' }
  const [error, setError] = useState('')
  const set = (key) => (value) => setDraft({ ...form, [key]: value })

  const missing = [
    !form.types.length && 'el plástico',
    !(Number(form.kg) > 0 || Number(form.bags) > 0) && 'los kilos o las bolsas',
    !form.place.trim() && 'la dirección',
    !form.hours.trim() && 'el horario',
  ].filter(Boolean)

  const onFile = (e) => {
    const file = e.target.files[0]
    e.target.value = ''
    if (!file) return
    if (!file.type.startsWith('image/')) return setError('Ese archivo no es una foto.')
    setError('')
    set('photo')(URL.createObjectURL(file))
  }

  const onSubmit = (e) => {
    e.preventDefault()
    if (missing.length) return
    const pickup = {
      ...form,
      id: Date.now(),
      place: form.place.trim(),
      hours: form.hours.trim(),
      kg: Number(form.kg) || null,
      bags: Number(form.bags) || null,
      status: 'Publicado',
    }
    save({ ...data, pickups: [pickup, ...data.pickups] }, 'Material publicado. Los recicladores ya pueden verlo.', true)
    setDraft(undefined)
  }

  const remove = (pickup) =>
    save({ ...data, pickups: data.pickups.filter((p) => p !== pickup) }, 'Publicación retirada.', true)

  return (
    <div className="ges-columns emp-form-first">
      <form className="com-card ges-form" onSubmit={onSubmit}>
        <h2>Publicar material para recoger</h2>
        <Chips legend="¿Qué plástico tienes?" options={materials} value={form.types} onValue={set('types')} />
        <div className="ges-pair ges-pair--even">
          <Field label="Kilos, más o menos" digits value={form.kg} onValue={set('kg')} maxLength={5} placeholder="240" />
          <Field label="O número de bolsas" digits value={form.bags} onValue={set('bags')} maxLength={4} placeholder="12" />
        </div>
        <Field label="¿Dónde se recoge?" value={form.place} onValue={set('place')} maxLength={90} placeholder="Dirección y barrio" />
        <Field label="¿A qué hora pueden ir?" value={form.hours} onValue={set('hours')} maxLength={60} placeholder="Ej.: Lun a vie, 9 a. m. a 3 p. m." />
        <label className="emp-photo">
          <input type="file" accept="image/*" onChange={onFile} className="visually-hidden" />
          {form.photo ? (
            <img
              src={form.photo}
              alt="Foto del material"
              onError={() => {
                set('photo')('')
                setError('No pudimos abrir esa foto. Prueba con JPG o PNG.')
              }}
            />
          ) : (
            <Icon name="camera" size={18} />
          )}
          <b>{form.photo ? 'Cambiar foto' : 'Agregar foto'}</b>
          <span>Opcional</span>
        </label>
        <div className="ges-submit ges-submit--end">
          <p className={error ? 'com-error' : 'com-help'} role="status">
            {error || (missing.length ? `Falta: ${missing.join(', ')}` : 'Listo para publicar')}
          </p>
          <button type="submit" className="ges-btn" disabled={missing.length > 0}>
            Publicar
          </button>
        </div>
      </form>

      <section className="com-card ges-table-card">
        <h2>Tus publicaciones</h2>
        <ul className="emp-pickups">
          {data.pickups.map((p) => (
            <li key={p.id}>
              {p.photo && <img src={p.photo} alt="" />}
              <div>
                <b>{p.place}</b>
                <p>
                  {p.types.join(', ')} · {amount(p)}
                </p>
                <p>{p.hours}</p>
              </div>
              <div className="emp-pickup-end">
                <span className={`com-status com-status--${statusClass[p.status]}`}>{p.status}</span>
                {p.status === 'Publicado' && (
                  <button type="button" className="com-link" aria-label={`Retirar ${p.place}`} onClick={() => remove(p)}>
                    Retirar
                  </button>
                )}
              </div>
            </li>
          ))}
        </ul>
        <p className="emp-how">
          <b>Así funciona:</b> los recicladores recogen en sacos y a cada uno se le paga por los kilos verificados.
        </p>
      </section>
    </div>
  )
}
