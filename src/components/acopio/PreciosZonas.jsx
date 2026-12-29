import { useState } from 'react'
import { prices, zones } from '../../data/acopio'
import { saveCenterPrices, saveZone } from '../../data/acopioApi'
import { materials } from '../../data/admin'
import { levels } from '../../data/comunidad'
import { Price } from '../admin/Precios'
import Icon from '../panel/Icon'
import { LevelDot } from '../panel/Piezas'
import NuevoDestino from './NuevoDestino'

const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`

// draft: { prices: { 'PET-B': '1600' }, zones: { id: { level, bonus } } }, solo con lo que se ha tocado
export default function PreciosZonas({ run, draft, setDraft }) {
  const changed = { prices: {}, zones: {}, ...draft }
  const [adding, setAdding] = useState(false)

  const saved = (type, grade) => String(prices[type]?.[grade.toLowerCase()] ?? '')
  const price = (type, grade) => changed.prices[`${type}-${grade}`] ?? saved(type, grade)
  const rows = materials
    .flatMap((type) => ['A', 'B'].map((grade) => ({ type, grade, price: Number(price(type, grade)), now: price(type, grade) })))
    .filter((r) => r.now !== saved(r.type, r.grade))
  const wrong = rows.some((r) => !(r.price > 0))

  const zoneNow = (z) => ({ level: z.level ? String(z.level) : '', bonus: String(z.bonus), ...changed.zones[z.id] })
  const touched = zones.filter((z) => {
    const now = zoneNow(z)
    return now.level !== (z.level ? String(z.level) : '') || now.bonus !== String(z.bonus)
  })
  const setZone = (z, change) =>
    setDraft({ ...changed, zones: { ...changed.zones, [z.id]: { ...changed.zones[z.id], ...change } } })

  const savePrices = async (e) => {
    e.preventDefault()
    if (!rows.length || wrong) return
    const ok = await run(() => saveCenterPrices(rows), plural(rows.length, 'precio actualizado.', 'precios actualizados.'))
    if (ok) setDraft({ ...changed, prices: {} })
  }

  const saveZones = async (e) => {
    e.preventDefault()
    if (!touched.length) return
    const ok = await run(async () => {
      for (const z of touched) {
        const now = zoneNow(z)
        await saveZone(z, {
          ...(now.level !== (z.level ? String(z.level) : '') && { nivel: Number(now.level) }),
          ...(now.bonus !== String(z.bonus) && { bono: Number(now.bonus || 0) }),
        })
      }
    }, plural(touched.length, 'zona actualizada.', 'zonas actualizadas.'))
    if (ok) setDraft({ ...changed, zones: {} })
  }

  return (
    <div className="ges-columns">
      <form className="com-card ges-form ges-prices" onSubmit={savePrices}>
        <h2>Precio por kilo</h2>
        <table className="ges-table">
          <thead>
            <tr>
              <th scope="col">Material</th>
              <th scope="col">Grado A</th>
              <th scope="col">Grado B</th>
            </tr>
          </thead>
          <tbody>
            {materials.map((type) => (
              <tr key={type}>
                <th scope="row">{type}</th>
                {['A', 'B'].map((grade) => (
                  <td key={grade} data-label={`Grado ${grade}`}>
                    <Price
                      label={`${type}, grado ${grade}, pesos por kilo`}
                      value={price(type, grade)}
                      saved={saved(type, grade)}
                      onChange={(value) => setDraft({ ...changed, prices: { ...changed.prices, [`${type}-${grade}`]: value } })}
                    />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
        <div className="ges-submit">
          <p className={wrong ? 'com-error' : 'com-help'} role="status">
            {wrong
              ? 'El precio debe ser mayor que cero.'
              : rows.length
                ? plural(rows.length, 'cambio sin guardar', 'cambios sin guardar')
                : 'Solo cambia en tu centro. Los pagos ya hechos quedan igual.'}
          </p>
          <button type="submit" className="ges-btn" disabled={!rows.length || wrong}>
            Guardar precios
          </button>
        </div>
      </form>

      <section className="com-card cen-stack">
        <h2>Zonas</h2>
        <form className="cen-stack" onSubmit={saveZones}>
          <table className="ges-table">
            <thead>
              <tr>
                <th scope="col">Zona</th>
                <th scope="col">Nivel</th>
                <th scope="col">Bono por kilo</th>
              </tr>
            </thead>
            <tbody>
              {zones.map((z) => {
                const now = zoneNow(z)
                return (
                  <tr key={z.id}>
                    <th scope="row">
                      {z.name}
                      <small>{z.type}</small>
                    </th>
                    <td data-label="Nivel">
                      <span className="cen-row" style={{ flexWrap: 'nowrap' }}>
                        {now.level && <LevelDot level={Number(now.level)} />}
                        <select
                          className="ges-select"
                          aria-label={`Nivel de ${z.name}`}
                          value={now.level}
                          onChange={(e) => setZone(z, { level: e.target.value })}
                        >
                          {!z.level && <option value="">Sin nivel</option>}
                          {levels.map((l, i) => (
                            <option key={l.label} value={i + 1}>
                              {i + 1}, {l.label.toLowerCase()}
                            </option>
                          ))}
                        </select>
                      </span>
                    </td>
                    <td data-label="Bono por kilo">
                      <Price
                        free
                        label={`Bono de ${z.name}, pesos por kilo`}
                        value={now.bonus}
                        saved={String(z.bonus)}
                        onChange={(bonus) => setZone(z, { bonus })}
                      />
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
          <div className="ges-submit">
            <p className="com-help" role="status">
              {touched.length
                ? plural(touched.length, 'zona sin guardar', 'zonas sin guardar')
                : 'El nivel lo ven todos los centros y la Alcaldía. El bono es solo de tu centro: 0 es sin bono.'}
            </p>
            <button type="submit" className="ges-btn" disabled={!touched.length}>
              Guardar zonas
            </button>
          </div>
        </form>
        {adding ? (
          <NuevoDestino run={run} onCancel={() => setAdding(false)} onCreated={() => setAdding(false)} />
        ) : (
          <button type="button" className="ges-btn ges-btn--line" onClick={() => setAdding(true)}>
            <Icon name="plus" size={18} /> Agregar destino
          </button>
        )}
      </section>
    </div>
  )
}
