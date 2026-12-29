import { useState } from 'react'
import { zones } from '../../data/acopio'
import { createDestination } from '../../data/acopioApi'
import { levels } from '../../data/comunidad'
import { zoneTypeLabel } from '../../data/territorioApi'
import { Field } from '../panel/Piezas'

const same = (a, b) => a.localeCompare(b, 'es', { sensitivity: 'base' }) === 0

// Destino que no está en la lista. onCreated recibe su nombre para dejarlo elegido
export default function NuevoDestino({ run, onCreated, onCancel }) {
  const [form, setForm] = useState({ name: '', type: 'barrio', level: '', place: null })
  const [note, setNote] = useState('Opcional: solo si estás en el lugar.')
  const name = form.name.trim()
  const taken = zones.some((z) => same(z.name, name))

  const locate = () => {
    if (!navigator.geolocation) return setNote('Este navegador no da la ubicación.')
    setNote('Buscando la ubicación…')
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setForm((f) => ({ ...f, place: { latitud: coords.latitude.toFixed(6), longitud: coords.longitude.toFixed(6) } }))
        setNote('Ubicación guardada.')
      },
      () => setNote('No pudimos obtener la ubicación. Puedes seguir sin ella.'),
      { enableHighAccuracy: true, timeout: 10000 },
    )
  }

  return (
    <form
      className="cen-stack cen-state"
      onSubmit={async (e) => {
        e.preventDefault()
        if (name.length < 3 || taken) return
        if (await run(() => createDestination({ name, type: form.type, level: Number(form.level), place: form.place }), `${name} ya está en la lista de destinos.`)) onCreated(name)
      }}
    >
      <b>Nuevo destino</b>
      <div className="ges-pair ges-pair--even">
        <Field label="Nombre del lugar" value={form.name} onValue={(v) => setForm({ ...form, name: v })} maxLength={60} placeholder="Ej.: Playa de Crespo" />
        <Field label="Qué tipo de lugar es">
          <select value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })}>
            {Object.entries(zoneTypeLabel).map(([id, label]) => (
              <option key={id} value={id}>
                {label}
              </option>
            ))}
          </select>
        </Field>
      </div>
      <Field label="Nivel de basura" note="Se puede cambiar después">
        <select value={form.level} onChange={(e) => setForm({ ...form, level: e.target.value })}>
          <option value="">Sin nivel todavía</option>
          {levels.map((l, i) => (
            <option key={l.label} value={i + 1}>
              Nivel {i + 1}, {l.label.toLowerCase()}
            </option>
          ))}
        </select>
      </Field>
      <p className={taken ? 'com-error' : 'com-help'} role="status">
        {taken ? 'Ese destino ya está en la lista.' : note}
      </p>
      <div className="cen-row">
        <button type="submit" className="ges-btn" disabled={name.length < 3 || taken}>
          Guardar destino
        </button>
        <button type="button" className="ges-btn ges-btn--line" onClick={locate}>
          {form.place ? 'Actualizar ubicación' : 'Usar mi ubicación'}
        </button>
        <button type="button" className="com-link" onClick={onCancel}>
          Cancelar
        </button>
      </div>
    </form>
  )
}
