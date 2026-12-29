import { useState } from 'react'
import { materials } from '../../data/admin'
import { savePrices } from '../../data/territorioApi'

export function Price({ label, value, saved, onChange, free }) {
  const wrong = !(Number(value) > 0) && !free
  return (
    <label className={`ges-price ${value !== saved ? 'changed' : ''}`}>
      <span aria-hidden="true">$</span>
      <input
        type="text"
        inputMode="numeric"
        value={value}
        maxLength={6}
        aria-label={label}
        aria-invalid={wrong}
        onChange={(e) => onChange(e.target.value.replace(/\D/g, ''))}
      />
    </label>
  )
}

export default function Precios({ data, save, draft = data.prices, setDraft }) {
  const { prices } = data
  const all = [
    ...materials.flatMap((m) => [
      [draft[m].a, prices[m].a],
      [draft[m].b, prices[m].b],
    ]),
    [draft.bonus, prices.bonus],
  ]
  const changes = all.filter(([now, before]) => now !== before).length
  const wrong = all.some(([now]) => !(Number(now) > 0))
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const onSubmit = async (e) => {
    e.preventDefault()
    if (!changes || wrong || busy) return
    setBusy(true)
    setError('')
    try {
      await savePrices(draft, materials)
      save({ ...data, prices: draft }, changes === 1 ? '1 precio actualizado.' : `${changes} precios actualizados.`)
      setDraft(undefined)
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <form className="com-card ges-form ges-prices" onSubmit={onSubmit}>
      <table className="ges-table">
        <thead>
          <tr>
            <th scope="col">Material</th>
            <th scope="col">Grado A, por kg</th>
            <th scope="col">Grado B, por kg</th>
          </tr>
        </thead>
        <tbody>
          {materials.map((m) => (
            <tr key={m}>
              <th scope="row">{m}</th>
              {['a', 'b'].map((grade) => (
                <td key={grade} data-label={`Grado ${grade.toUpperCase()}`}>
                  <Price
                    label={`${m}, grado ${grade.toUpperCase()}, pesos por kilo`}
                    value={draft[m][grade]}
                    saved={prices[m][grade]}
                    onChange={(value) => setDraft({ ...draft, [m]: { ...draft[m], [grade]: value } })}
                  />
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>

      <div className="ges-bonus">
        <div>
          <h2>Bono de zona</h2>
          <p>Se suma a cada kilo recogido en zonas de nivel 4 y 5.</p>
        </div>
        <Price
          label="Bono de zona, pesos por kilo"
          value={draft.bonus}
          saved={prices.bonus}
          onChange={(bonus) => setDraft({ ...draft, bonus })}
        />
      </div>

      <div className="ges-submit">
        <p className={wrong || error ? 'com-error' : 'com-help'} role="status">
          {error ||
            (wrong
              ? 'Todos los precios deben ser mayores que cero.'
              : changes
                ? `${changes} ${changes === 1 ? 'cambio' : 'cambios'} sin guardar`
                : 'No hay cambios por guardar')}
        </p>
        {changes > 0 && (
          <button type="button" className="ges-btn ges-btn--line" onClick={() => setDraft(undefined)}>
            Descartar
          </button>
        )}
        <button type="submit" className="ges-btn" disabled={!changes || wrong || busy}>
          {busy ? 'Guardando…' : 'Guardar cambios'}
        </button>
      </div>
    </form>
  )
}
