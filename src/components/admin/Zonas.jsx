import { useState } from 'react'
import { addZone, zoneTypes } from '../../data/admin'
import Icon from '../panel/Icon'
import { LevelDot } from '../panel/Piezas'

const empty = { name: '', type: zoneTypes[0], base: '' }
const same = (a, b) => a.localeCompare(b, 'es', { sensitivity: 'base' }) === 0

export default function Zonas({ data, save }) {
  const [form, setForm] = useState(empty)
  const [errors, setErrors] = useState({})

  const change = (key) => (e) => {
    const value = key === 'base' ? e.target.value.replace(/\D/g, '') : e.target.value
    setForm({ ...form, [key]: value })
    setErrors({ ...errors, [key]: '' })
  }

  const onSubmit = (e) => {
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
    if (found.name || found.base) return
    save(addZone(data, { name, type: form.type, base }), `${name} agregada.`, true)
    setForm(empty)
  }

  return (
    <div className="ges-columns ges-columns--table">
      <section className="com-card ges-table-card">
        <h2>Zonas de Cartagena</h2>
        <table className="ges-table">
          <thead>
            <tr>
              <th scope="col">Zona</th>
              <th scope="col">Nivel</th>
              <th scope="col">Antes</th>
              <th scope="col">Ahora</th>
              <th scope="col">Reducción</th>
              <th scope="col">Reportes, 7 días</th>
            </tr>
          </thead>
          <tbody>
            {data.zones.map((z) => {
              const less = Math.round((1 - z.now / z.base) * 100)
              return (
                <tr key={z.name}>
                  <th scope="row">
                    {z.name}
                    <small>{z.type}</small>
                  </th>
                  <td data-label="Nivel">
                    {z.level ? (
                      <>
                        <LevelDot level={z.level} />
                        <span className="visually-hidden">Nivel {z.level}</span>
                      </>
                    ) : (
                      'Sin nivel'
                    )}
                  </td>
                  <td data-label="Antes">{z.base} kg</td>
                  <td data-label="Ahora">{z.now} kg</td>
                  <td data-label="Reducción">
                    <span className="ges-less">
                      <i aria-hidden="true">
                        <b style={{ width: `${less}%` }} />
                      </i>
                      {less} %
                    </span>
                  </td>
                  <td data-label="Reportes, 7 días">
                    {z.week || <span className="com-status com-status--recoleccion">Ninguno</span>}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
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
        <button type="submit" className="ges-btn">
          <Icon name="plus" size={18} /> Agregar zona
        </button>
      </form>
    </div>
  )
}
