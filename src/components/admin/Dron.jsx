import { useState } from 'react'
import { levels } from '../../data/comunidad'
import { loadTerritory, sendFlight } from '../../data/territorioApi'
import { esFoto, prepararFoto } from '../../utils/foto'
import Icon from '../panel/Icon'
import { LevelDot } from '../panel/Piezas'

const statusClass = { Pendiente: 'recoleccion', Validada: 'limpio', Rechazada: 'rechazado' }

export default function Dron({ data, save }) {
  // photos: [{ url, file }]: la vista previa y el archivo que se sube
  const [photos, setPhotos] = useState([])
  const [zone, setZone] = useState('')
  const [level, setLevel] = useState(0)
  const [error, setError] = useState('')
  const [sending, setSending] = useState(false)

  const missing = [!photos.length && 'las imágenes', !zone && 'la zona', !level && 'el nivel'].filter(Boolean)

  const onFiles = async (e) => {
    const files = [...e.target.files]
    e.target.value = ''
    const images = files.filter(esFoto)
    setError(images.length < files.length ? 'Solo se pueden cargar imágenes.' : '')
    const ready = await Promise.all(images.map(prepararFoto)) // achica cada imagen antes de subirla
    setPhotos((list) => [...list, ...ready.map(({ file, preview }) => ({ url: preview, file }))])
  }

  const remove = (index) => {
    if (photos[index].url) URL.revokeObjectURL(photos[index].url)
    setPhotos((list) => list.filter((_, i) => i !== index))
  }

  const onSubmit = async (e) => {
    e.preventDefault()
    if (missing.length || sending) return
    setSending(true)
    setError('')
    try {
      const zoneId = data.zones.find((z) => z.name === zone).id
      const flight = await sendFlight({ zoneId, level, files: photos.map((p) => p.file) })
      save({ ...data, ...(await loadTerritory()) }, `Vuelo ${flight.codigo} guardado. Ya está en Reportes pendientes.`)
      photos.forEach((p) => p.url && URL.revokeObjectURL(p.url))
      setPhotos([])
      setZone('')
      setLevel(0)
    } catch (err) {
      setError(err.message)
    } finally {
      setSending(false)
    }
  }

  return (
    <div className="ges-columns">
      <form className="com-card ges-form" onSubmit={onSubmit}>
        <h2>Cargar un vuelo</h2>
        <label className="com-photo ges-upload">
          <input type="file" accept="image/*" multiple onChange={onFiles} className="visually-hidden" />
          <i>
            <Icon name="drone" size={24} />
          </i>
          <b>{photos.length ? 'Agregar más imágenes' : 'Cargar imágenes de dron'}</b>
          <span>Puedes elegir varias a la vez</span>
        </label>
        {error && (
          <p className="com-error" role="alert">
            {error}
          </p>
        )}
        {photos.length > 0 && (
          <ul className="ges-thumbs">
            {photos.map(({ url }, i) => (
              <li key={url || i}>
                {url ? <img src={url} alt={`Imagen ${i + 1}`} /> : <span>Imagen {i + 1}</span>}
                <button type="button" aria-label={`Quitar la imagen ${i + 1}`} onClick={() => remove(i)}>
                  <Icon name="close" size={14} />
                </button>
              </li>
            ))}
          </ul>
        )}

        <label className="com-field">
          <span>Zona</span>
          <select value={zone} onChange={(e) => setZone(e.target.value)}>
            <option value="" disabled>
              Elige la zona
            </option>
            {data.zones.map((z) => (
              <option key={z.name}>{z.name}</option>
            ))}
          </select>
        </label>

        <fieldset className="com-levels">
          <legend>Nivel de basura</legend>
          {levels.map((l) => (
            <label key={l.id}>
              <input type="radio" name="level" checked={level === l.id} onChange={() => setLevel(l.id)} />
              <LevelDot level={l.id} />
              <span>{l.label}</span>
            </label>
          ))}
        </fieldset>

        <div className="ges-submit">
          <p className="com-help" role="status">
            {missing.length
              ? `Falta: ${missing.join(', ')}`
              : `${photos.length} ${photos.length === 1 ? 'imagen lista' : 'imágenes listas'}`}
          </p>
          <button type="submit" className="ges-btn" disabled={missing.length > 0 || sending}>
            {sending ? 'Guardando…' : 'Guardar vuelo'}
          </button>
        </div>
      </form>

      <section className="com-card ges-table-card">
        <h2>Vuelos</h2>
        <table className="ges-table">
          <thead>
            <tr>
              <th scope="col">Vuelo</th>
              <th scope="col">Zona</th>
              <th scope="col">Fecha</th>
              <th scope="col">Estado</th>
            </tr>
          </thead>
          <tbody>
            {data.flights.map((f) => (
              <tr key={f.id}>
                <th scope="row">{f.id}</th>
                <td data-label="Zona">{f.zone}</td>
                <td data-label="Fecha">{f.date}</td>
                <td data-label="Estado">
                  <span className={`com-status com-status--${statusClass[f.status]}`}>{f.status}</span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <a className="com-link" href="#admin/pendientes">
          Revisar los pendientes
        </a>
      </section>
    </div>
  )
}
