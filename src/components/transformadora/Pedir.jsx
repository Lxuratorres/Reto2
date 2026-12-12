import { materials } from '../../data/admin'
import { kilos, shortDate, today } from '../../data/formato'
import { gradeNotes, gradeUses } from '../../data/transformadora'
import { askOrder, reserveLot } from '../../data/transformadoraApi'
import { Choice, Field, Options } from '../panel/Piezas'

const empty = { type: materials[0], grade: 'A', kg: '', date: '' }

export default function Pedir({ data, run, draft: form = empty, setDraft }) {
  const set = (key) => (value) => setDraft({ ...form, [key]: value })
  const kg = Number(form.kg)
  const past = form.date && form.date < today()
  const missing = [!(kg > 0) && 'la cantidad', !form.date && 'la fecha'].filter(Boolean)
  const ready = !missing.length && !past
  const matches = data.lots.filter((l) => l.type === form.type && l.grade === form.grade)

  const onSubmit = async (e) => {
    e.preventDefault()
    if (!ready) return
    const ok = await run(
      () => askOrder({ ...form, kg }),
      (order) => `Pedido ${order.codigo} enviado al acopio.`,
    )
    if (ok) setDraft(undefined)
  }

  const reserve = async (lot) => {
    const ok = await run(
      () => reserveLot(lot),
      (order) => `Lote HV-${lot.id} reservado. Es tu pedido ${order.codigo}.`,
    )
    if (ok) setDraft(undefined)
  }

  return (
    <div className="ges-columns tra-order">
      <form className="com-card ges-form" onSubmit={onSubmit}>
        <h2>¿Qué necesitas?</h2>
        <Field label="Plástico">
          <Options value={form.type} onValue={set('type')} options={materials} />
        </Field>
        <div className="tra-grades">
          <Choice
            legend="Grado"
            name="grade"
            value={form.grade}
            onValue={set('grade')}
            options={['A', 'B'].map((g) => [g, `Grado ${g}`, gradeNotes[g]])}
          />
        </div>
        <div className="tra-pair">
          <Field label="Cantidad en kilos" digits value={form.kg} onValue={set('kg')} maxLength={5} placeholder="500" />
          <Field label="¿Para cuándo?" type="date" min={today()} value={form.date} onValue={set('date')} />
        </div>
        <div className="ges-submit ges-submit--end">
          <p className={past ? 'com-error' : 'com-help'} role="status">
            {past
              ? 'La fecha ya pasó. Elige una desde hoy.'
              : missing.length
                ? `Falta: ${missing.join(' y ')}`
                : `${kilos(kg)} de ${form.type}, Grado ${form.grade}, para el ${shortDate(form.date)}.`}
          </p>
          <button type="submit" className="ges-btn" disabled={!ready}>
            Enviar pedido
          </button>
        </div>
      </form>

      <section className="com-card">
        <h2>Ya disponible en el acopio</h2>
        {matches.length ? (
          <>
            <p className="com-help">Si te sirve, resérvalo y no tienes que esperar.</p>
            <ul className="ges-rows">
              {matches.map((l) => (
                <li key={l.id}>
                  <span>
                    <strong>{kilos(l.kg)}</strong>
                    {l.type}, Grado {l.grade}
                    <small>
                      HV-{l.id}, de {l.place}
                    </small>
                  </span>
                  <button
                    type="button"
                    className="ges-btn ges-btn--line"
                    aria-label={`Reservar lote HV-${l.id}`}
                    onClick={() => reserve(l)}
                  >
                    Reservar
                  </button>
                </li>
              ))}
            </ul>
          </>
        ) : (
          <p className="com-help">
            Ahora no hay lotes de {form.type}, Grado {form.grade}. Envía el pedido y el acopio lo reúne.
          </p>
        )}
        <p className="tra-use">
          <b>El Grado {form.grade} sirve para</b>
          {gradeUses[form.grade]}
        </p>
      </section>
    </div>
  )
}
