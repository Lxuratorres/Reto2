import { allZones, benefitTypes } from '../../data/empresa'
import { createBenefit } from '../../data/empresaApi'
import { kilos, shortDate, today } from '../../data/formato'
import { Field, Options } from '../panel/Piezas'

const empty = { type: benefitTypes[0], name: '', kg: '', slots: '', zone: allZones, until: '' }

export default function Beneficios({ data, run, draft: form = empty, setDraft }) {
  const set = (key) => (value) => setDraft({ ...form, [key]: value })
  const past = form.until && form.until < today()
  const missing = [
    !form.name.trim() && 'la descripción',
    !(Number(form.kg) > 0) && 'los kilos',
    !(Number(form.slots) > 0) && 'los cupos',
    !form.until && 'la fecha',
  ].filter(Boolean)

  const onSubmit = async (e) => {
    e.preventDefault()
    if (missing.length || past) return
    const ok = await run(() => createBenefit(form), `${form.name.trim()} ya está disponible.`)
    if (ok) setDraft(undefined)
  }

  return (
    <div className="ges-columns emp-form-first">
      <form className="com-card ges-form" onSubmit={onSubmit}>
        <h2>Crear beneficio</h2>
        <Field label="¿Qué vas a dar?" value={form.name} onValue={set('name')} maxLength={60} placeholder="Ej.: Mercado básico familiar" />
        <div className="ges-pair ges-pair--even">
          <Field label="Tipo">
            <Options value={form.type} onValue={set('type')} options={benefitTypes} />
          </Field>
          <Field label="Zona">
            <Options value={form.zone} onValue={set('zone')} options={data.zoneOptions} />
          </Field>
        </div>
        <div className="ges-pair ges-pair--even">
          <Field label="Kilos para ganarlo" digits value={form.kg} onValue={set('kg')} maxLength={5} placeholder="20" />
          <Field label="Cupos" digits value={form.slots} onValue={set('slots')} maxLength={4} placeholder="10" />
        </div>
        <Field label="Disponible hasta" type="date" min={today()} value={form.until} onValue={set('until')} />
        <div className="ges-submit ges-submit--end">
          <p className={past ? 'com-error' : 'com-help'} role="status">
            {past
              ? 'La fecha ya pasó. Elige una desde hoy.'
              : missing.length
                ? `Falta: ${missing.join(', ')}`
                : `Con ${form.kg} kg se gana este beneficio.`}
          </p>
          <button type="submit" className="ges-btn" disabled={missing.length > 0 || past}>
            Crear beneficio
          </button>
        </div>
      </form>

      <section className="com-card ges-table-card">
        <h2>Tus beneficios</h2>
        <table className="ges-table">
          <thead>
            <tr>
              <th scope="col">Beneficio</th>
              <th scope="col">Se gana con</th>
              <th scope="col">Entregados</th>
              <th scope="col">Hasta</th>
            </tr>
          </thead>
          <tbody>
            {!data.benefits.length && (
              <tr>
                <td colSpan={4}>Todavía no has creado beneficios.</td>
              </tr>
            )}
            {data.benefits.map((b) => (
              <tr key={b.id}>
                <th scope="row">
                  {b.name}
                  <small>
                    {b.type} · {b.zone}
                  </small>
                </th>
                <td data-label="Se gana con">{kilos(b.kg)}</td>
                <td data-label="Entregados">
                  <span className="ges-less">
                    <i aria-hidden="true">
                      <b style={{ width: `${(b.used / b.slots) * 100}%` }} />
                    </i>
                    {b.used} de {b.slots}
                  </span>
                </td>
                <td data-label="Hasta">{shortDate(b.until)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </div>
  )
}
