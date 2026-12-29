import { useEffect, useRef, useState } from 'react'
import { setTag } from '../../data/acopioApi'
import Icon from '../panel/Icon'

// Lee un tag NFC con el celular (Chrome en Android). onTag recibe su número
export function TagButton({ onTag, onError }) {
  const [reading, setReading] = useState(false)
  const stop = useRef(null)

  useEffect(() => () => stop.current?.abort(), [])

  const read = async () => {
    if (reading) {
      stop.current?.abort()
      return setReading(false)
    }
    if (!('NDEFReader' in window)) {
      return onError('Pon el cursor en la casilla y acerca el tag al lector USB. Con el celular funciona en Chrome para Android.')
    }
    onError('')
    const control = new AbortController()
    stop.current = control
    try {
      const reader = new window.NDEFReader()
      await reader.scan({ signal: control.signal })
      setReading(true)
      reader.onreading = ({ serialNumber }) => {
        control.abort()
        setReading(false)
        if (serialNumber) onTag(serialNumber)
        else onError('Ese tag no tiene número propio. Usa otro.')
      }
      reader.onreadingerror = () => onError('No se pudo leer. Acerca el tag otra vez.')
    } catch {
      setReading(false)
      onError('No pudimos usar el NFC. Actívalo en el celular y acepta el permiso.')
    }
  }

  return (
    <button type="button" className="ges-btn ges-btn--line" onClick={read}>
      <Icon name="tag" size={18} /> {reading ? 'Acerca el tag…' : 'Leer tag'}
    </button>
  )
}

// Une un tag a un carnet o a un saco, para leerlo con cualquiera de los dos
export default function TagForm({ code, tag, run }) {
  const [value, setValue] = useState('')
  const [error, setError] = useState('')
  const save = async (uid) => {
    if (await run(() => setTag(code, uid), uid ? `Tag vinculado a ${code}.` : `${code} quedó sin tag.`)) setValue('')
  }

  if (tag) {
    return (
      <p className="aco-linked">
        <Icon name="tag" size={18} /> Tag {tag}
        <button type="button" className="com-link" onClick={() => save(null)}>
          Quitar
        </button>
      </p>
    )
  }
  return (
    <form
      className="cen-stack"
      onSubmit={(e) => {
        e.preventDefault()
        if (value.trim().length > 3) save(value)
      }}
    >
      <label className="com-field">
        <span>Número del tag</span>
        <input
          type="text"
          value={value}
          maxLength={40}
          autoComplete="off"
          placeholder="Acércalo al lector o escríbelo"
          onChange={(e) => {
            setValue(e.target.value)
            setError('')
          }}
        />
      </label>
      {error && (
        <p className="com-error" role="alert">
          {error}
        </p>
      )}
      <div className="cen-row">
        <TagButton onTag={save} onError={setError} />
        <button type="submit" className="ges-btn" disabled={value.trim().length < 4}>
          Vincular tag
        </button>
      </div>
    </form>
  )
}
