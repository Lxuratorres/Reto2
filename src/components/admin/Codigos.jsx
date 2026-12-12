import { useEffect, useState } from 'react'
import { codeName, codeStatuses, codeTypes, nextCodes } from '../../data/admin'
import { createCodes, setCodeStatus } from '../../data/territorioApi'
import Icon from '../panel/Icon'
import { qrPath } from './qr'

const maxCodes = 500

function Qr({ code }) {
  return (
    <figure className="ges-qr">
      <svg viewBox="-4 -4 29 29" role="img" aria-label={`Código QR ${codeName(code)}`} shapeRendering="crispEdges">
        <path d={qrPath(codeName(code))} />
      </svg>
      <figcaption>{codeName(code)}</figcaption>
    </figure>
  )
}

export default function Codigos({ data, save }) {
  const [type, setType] = useState('carnet')
  const [quantity, setQuantity] = useState('100')
  const [filter, setFilter] = useState('Todos')
  const [sheet, setSheet] = useState([])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const amount = Number(quantity)
  const valid = amount >= 1 && amount <= maxCodes
  const upcoming = valid ? nextCodes(data, type, amount) : []

  // La hoja se dibuja primero y luego se abre la ventana de impresión
  useEffect(() => {
    if (sheet.length) window.print()
  }, [sheet])

  // Los números los asigna el servidor, así dos personas nunca imprimen el mismo código
  const onSubmit = async (e) => {
    e.preventDefault()
    if (!valid || busy) return
    setBusy(true)
    setError('')
    try {
      const created = await createCodes(type, amount)
      save(
        { ...data, codes: [...created.toReversed(), ...data.codes] },
        `${amount} ${amount === 1 ? 'código creado' : 'códigos creados'}.`,
      )
      setSheet(created)
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  const setStatus = async (code, status) => {
    setError('')
    try {
      await setCodeStatus(codeName(code), status)
      save(
        { ...data, codes: data.codes.map((c) => (c === code ? { ...c, status } : c)) },
        `${codeName(code)}: ${status.toLowerCase()}.`,
      )
    } catch (err) {
      setError(err.message)
    }
  }

  const shown = data.codes.filter((c) => filter === 'Todos' || c.status === filter)

  return (
    <>
      <div className="ges-columns">
        <form className="com-card ges-form" onSubmit={onSubmit}>
          <h2>Generar códigos</h2>
          <div className="ges-pair">
            <label className="com-field">
              <span>Para qué son</span>
              <select value={type} onChange={(e) => setType(e.target.value)}>
                {Object.entries(codeTypes).map(([id, t]) => (
                  <option key={id} value={id}>
                    {t.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="com-field">
              <span>Cantidad</span>
              <input
                type="text"
                inputMode="numeric"
                value={quantity}
                maxLength={3}
                aria-invalid={!valid}
                aria-describedby="codes-help"
                onChange={(e) => setQuantity(e.target.value.replace(/\D/g, ''))}
              />
            </label>
          </div>
          <div className="ges-preview">
            {upcoming.slice(0, 6).map((c) => (
              <Qr key={codeName(c)} code={c} />
            ))}
          </div>
          <p className={valid ? 'com-help' : 'com-error'} id="codes-help" role="status">
            {!valid
              ? `Escribe una cantidad de 1 a ${maxCodes}.`
              : amount === 1
                ? `Se creará ${codeName(upcoming[0])}.`
                : `De ${codeName(upcoming[0])} a ${codeName(upcoming.at(-1))}.`}
          </p>
          {error && (
            <p className="com-error" role="alert">
              {error}
            </p>
          )}
          <button type="submit" className="ges-btn" disabled={!valid || busy}>
            <Icon name="print" size={18} /> {busy ? 'Creando…' : 'Crear e imprimir'}
          </button>
          <p className="com-note">Para guardarlos como PDF, elige “Guardar como PDF” en la ventana de impresión.</p>
        </form>

        <section className="com-card ges-table-card">
          <h2>Estado de los códigos</h2>
          <div className="com-filters" role="group" aria-label="Filtrar por estado">
            {['Todos', ...codeStatuses].map((s) => (
              <button key={s} type="button" aria-pressed={filter === s} onClick={() => setFilter(s)}>
                {s} · {s === 'Todos' ? data.codes.length : data.codes.filter((c) => c.status === s).length}
              </button>
            ))}
          </div>
          <div className="ges-scroll" tabIndex={0} role="region" aria-label="Lista de códigos">
            <table className="ges-table">
              <thead>
                <tr>
                  <th scope="col">Código</th>
                  <th scope="col">Tipo</th>
                  <th scope="col">Estado</th>
                </tr>
              </thead>
              <tbody>
                {shown.map((c) => (
                  <tr key={codeName(c)}>
                    <th scope="row">{codeName(c)}</th>
                    <td data-label="Tipo">{codeTypes[c.type].short}</td>
                    <td data-label="Estado">
                      <select
                        className="ges-select"
                        value={c.status}
                        aria-label={`Estado de ${codeName(c)}`}
                        onChange={(e) => setStatus(c, e.target.value)}
                      >
                        {codeStatuses.map((s) => (
                          <option key={s}>{s}</option>
                        ))}
                      </select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {!shown.length && <p className="com-help">No hay códigos en este estado.</p>}
          </div>
        </section>
      </div>

      {/* Solo se ve al imprimir */}
      <div className="ges-sheet" aria-hidden="true">
        {sheet.map((c) => (
          <Qr key={codeName(c)} code={c} />
        ))}
      </div>
    </>
  )
}
