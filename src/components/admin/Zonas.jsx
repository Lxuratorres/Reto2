import { useState } from 'react'
import { zoneTypes } from '../../data/admin'
import { createZone, loadTerritory } from '../../data/territorioApi'
import Icon from '../panel/Icon'
import ZoneTable from '../panel/ZoneTable'

const empty = { name: '', type: zoneTypes[0], base: '' }
const same = (a, b) => a.localeCompare(b, 'es', { sensitivity: 'base' }) === 0

export default function Zonas({ data, save }) {
  const [form, setForm] = useState(empty)
  const [errors, setErrors] = useState({})
  const [sending, setSending] = useState(false)

  const change = (key) => (e) => {
    const value = key === 'base' ? e.target.value.replace(/\D/g, '') : e.target.value
    setForm({ ...form, [key]: value })
    setErrors({ ...errors, [key]: '' })
  }

  const onSubmit = async (e) => {
    e.preventDefault()
    const name = form.name.trim()
    const base = Number(form.base)
    const found = {
      name: !name
        ? 'Escribe el nombre de la zona.'
        : data.zones.some((z) => same(z.name, name))
          ? 'Esa zona ya existe.'
          : '',
      base: base > 0 ? '' : 'Escribe cuántos kilos hay hoy.',
    }
    setErrors(found)
    if (found.name || found.base || sending) return
    setSending(true)
    try {
      await createZone({ name, type: form.type, base })
      save({ ...data, ...(await loadTerritory()) }, `${name} agregada.`)
      setForm(empty)
    } catch (err) {
      setErrors({ name: err.message })
    } finally {
      setSending(false)
    }
  }

  return (
    <div className="ges-columns ges-columns--table">
      <section className="com-card ges-table-card">
        <h2>Zonas de Cartagena</h2>
        <ZoneTable zones={data.zones} reports />
      </section>

      <form className="com-card ges-form" onSubmit={onSubmit} noValidate>
        <h2>Agregar zona</h2>
        <label className="com-field">
          <span>Nombre</span>
          <input
            type="text"
            value={form.name}
            maxLength={60}
            placeholder="Ej.: Playa de Crespo"
            aria-invalid={Boolean(errors.name)}
            aria-describedby="zone-name-error"
            onChange={change('name')}
          />
        </label>
        <p className="com-error" id="zone-name-error" role="alert">
          {errors.name}
        </p>
        <label className="com-field">
          <span>Tipo</span>
          <select value={form.type} onChange={change('type')}>
            {zoneTypes.map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
        </label>
        <label className="com-field">
          <span>Kilos de basura hoy</span>
          <input
            type="text"
            inputMode="numeric"
            value={form.base}
            maxLength={6}
            placeholder="500"
            aria-invalid={Boolean(errors.base)}
            aria-describedby="zone-base-error zone-base-help"
            onChange={change('base')}
          />
        </label>
        <p className="com-error" id="zone-base-error" role="alert">
          {errors.base}
        </p>
        <p className="com-help" id="zone-base-help">
          Es el punto de partida para medir cuánto baja.
        </p>
        <button type="submit" className="ges-btn" disabled={sending}>
          <Icon name="plus" size={18} /> {sending ? 'Guardando…' : 'Agregar zona'}
        </button>
      </form>
    </div>
  )
}
