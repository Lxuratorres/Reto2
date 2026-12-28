import { levels } from '../../data/comunidad'
import { kilos } from '../../data/formato'
import Icon from './Icon'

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

// Opciones para elegir una. options: [[valor, título, detalle, marca a la derecha]]
export function Choice({ legend, name, value, onValue, options }) {
  return (
    <fieldset className="ges-choice">
      <legend className="visually-hidden">{legend}</legend>
      {options.map(([option, title, detail, mark]) => (
        <label key={title}>
          <input type="radio" name={name} checked={value === option} onChange={() => onValue(option)} />
          <span>
            <b>{title}</b>
            {detail}
          </span>
          {mark}
        </label>
      ))}
    </fieldset>
  )
}

// Barras horizontales. items: [[nombre, valor]]. max: valor que llena la barra
export function BarList({ items, max, format = (n) => n.toLocaleString('es-CO') }) {
  const largest = max ?? Math.max(1, ...items.map(([, value]) => value))
  return (
    <ul className="ges-bars ges-bars--list">
      {items.map(([name, value]) => (
        <li key={name}>
          <p>
            <b>{name}</b>
            <span>{format(value)}</span>
          </p>
          <div aria-hidden="true">
            <i style={{ width: `${(value / largest) * 100}%` }} />
          </div>
        </li>
      ))}
    </ul>
  )
}

// Avance hacia una meta en kilos. Va dentro de <ul className="ges-progress">
export function Progress({ name, value, goal, detail, label }) {
  return (
    <li>
      <p>
        <b>{name}</b>
        <span>{label ?? `${value.toLocaleString('es-CO')} de ${kilos(goal)}`}</span>
      </p>
      <div aria-hidden="true">
        <i style={{ width: `${Math.min(100, (value / goal) * 100)}%` }} />
      </div>
      {detail && <small>{detail}</small>}
    </li>
  )
}

export function PhotoField({ label, value, onValue, onError }) {
  const onFile = (e) => {
    const file = e.target.files[0]
    e.target.value = ''
    if (!file) return
    if (!file.type.startsWith('image/')) return onError('Ese archivo no es una foto.')
    onError('')
    onValue(URL.createObjectURL(file))
  }
  return (
    <label className="ges-photo">
      <input type="file" accept="image/*" onChange={onFile} className="visually-hidden" />
      {value ? (
        <img
          src={value}
          alt={label}
          onError={() => {
            onValue('')
            onError('No pudimos abrir esa foto. Prueba con JPG o PNG.')
          }}
        />
      ) : (
        <Icon name="camera" size={18} />
      )}
      <b>{value ? 'Cambiar foto' : label}</b>
      {!value && <span>Opcional</span>}
    </label>
  )
}

// Barras verticales. items: [[nombre, valor]]. Va dentro de una tarjeta con className="ges-chart"
export function Columns({ items }) {
  const largest = Math.max(1, ...items.map(([, value]) => value))
  return (
    <ol>
      {items.map(([name, value]) => (
        <li key={name}>
          <span>{value.toLocaleString('es-CO')}</span>
          <i aria-hidden="true" style={{ '--part': value / largest }} />
          <b>{name}</b>
        </li>
      ))}
    </ol>
  )
}

// Lista de datos. items: [[nombre, valor]]
export function Facts({ items }) {
  return (
    <dl className="ges-facts">
      {items.map(([name, value]) => (
        <div key={name}>
          <dt>{name}</dt>
          <dd>{value}</dd>
        </div>
      ))}
    </dl>
  )
}
