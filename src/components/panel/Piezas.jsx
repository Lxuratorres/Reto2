import { levels } from '../../data/comunidad'

// Piezas que usan las vistas de todos los roles

export function Title({ eyebrow, children, text }) {
  return (
    <header className="com-title">
      {eyebrow && <p className="com-eyebrow">{eyebrow}</p>}
      <h1>{children}</h1>
      <p>{text}</p>
    </header>
  )
}

export function Kpi({ value, name, detail }) {
  return (
    <div className="com-kpi">
      <strong>{value}</strong>
      <span>{name}</span>
      <small>{detail}</small>
    </div>
  )
}

export function LevelDot({ level }) {
  const { color, ink } = levels[level - 1]
  return (
    <span className="com-dot" style={{ background: color, color: ink }} aria-hidden="true">
      {level}
    </span>
  )
}

// Campo con su nombre. digits: solo acepta números enteros. Con children reemplaza el input
export function Field({ label, note, digits, onValue, children, ...input }) {
  const onChange = (e) => onValue(digits ? e.target.value.replace(/\D/g, '') : e.target.value)
  return (
    <label className="com-field">
      <span>
        {label}
        {note && <small>{note}</small>}
      </span>
      {children ?? <input type="text" inputMode={digits ? 'numeric' : undefined} onChange={onChange} {...input} />}
    </label>
  )
}

export function Options({ value, onValue, options }) {
  return (
    <select value={value} onChange={(e) => onValue(e.target.value)}>
      {options.map((o) => (
        <option key={o}>{o}</option>
      ))}
    </select>
  )
}

// Opciones para marcar varias
export function Chips({ legend, note, options, value, onValue }) {
  const toggle = (o) => onValue(value.includes(o) ? value.filter((v) => v !== o) : [...value, o])
  return (
    <fieldset className="com-waste">
      <legend>
        {legend}
        {note && <small>{note}</small>}
      </legend>
      {options.map((o) => (
        <label key={o}>
          <input type="checkbox" checked={value.includes(o)} onChange={() => toggle(o)} />
          {o}
        </label>
      ))}
    </fieldset>
  )
}
