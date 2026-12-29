import { useEffect, useRef, useState } from 'react'
import { cleanTag, initials, tagCodes } from '../../data/acopio'
import Icon from '../panel/Icon'
import { TagButton } from './Tag'

// Piezas que se repiten en varias pantallas de acopio

export function Person({ person, detail }) {
  return (
    <div className="aco-person">
      {person.photo ? <img src={person.photo} alt="" /> : <i aria-hidden="true">{initials(person.name)}</i>}
      <div>
        <b>{person.name}</b>
        <small>{detail ?? `${person.code} · ${person.group || 'Sin grupo'}`}</small>
      </div>
    </div>
  )
}

// Recorrido por pasos. Se puede volver a un paso anterior tocándolo
export function Steps({ names, step, onStep }) {
  return (
    <ol className="aco-steps">
      {names.map((name, i) => (
        <li key={name}>
          <button
            type="button"
            className={i < step ? 'done' : undefined}
            disabled={i > step}
            aria-current={i === step ? 'step' : undefined}
            onClick={() => onStep(i)}
          >
            <span className={`com-num ${i < step ? 'done' : ''}`}>{i < step ? <Icon name="check" size={14} /> : i + 1}</span>
            <b>{name}</b>
          </button>
        </li>
      ))}
    </ol>
  )
}

// Chrome en Android y Mac trae su propio lector. En Windows, iPhone y Firefox se usa jsQR
async function qrReader() {
  const formats = (await window.BarcodeDetector?.getSupportedFormats?.().catch(() => [])) ?? []
  if (formats.includes('qr_code')) {
    const reader = new window.BarcodeDetector({ formats: ['qr_code'] })
    return async (video) => (await reader.detect(video))[0]?.rawValue
  }
  const { default: jsQR } = await import('jsqr')
  const canvas = document.createElement('canvas')
  const context = canvas.getContext('2d', { willReadFrequently: true })
  return async (video) => {
    if (!video.videoWidth) return ''
    canvas.width = video.videoWidth
    canvas.height = video.videoHeight
    context.drawImage(video, 0, 0)
    return jsQR(context.getImageData(0, 0, canvas.width, canvas.height).data, canvas.width, canvas.height)?.data
  }
}

function Camera({ onCode, onFail }) {
  const video = useRef(null)

  useEffect(() => {
    let stream
    let timer
    let closed = false
    const start = async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } })
        if (closed) return stream.getTracks().forEach((t) => t.stop())
        video.current.srcObject = stream
        await video.current.play()
        const read = await qrReader()
        const look = async () => {
          if (closed) return
          const code = await read(video.current).catch(() => '')
          if (closed) return
          if (code) onCode(code)
          else timer = setTimeout(look, 250)
        }
        look()
      } catch {
        if (!closed) onFail('No pudimos usar la cámara. Revisa el permiso o escribe el código.')
      }
    }
    start()
    return () => {
      closed = true
      clearTimeout(timer)
      stream?.getTracks().forEach((t) => t.stop())
    }
    // La cámara se abre una sola vez
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return <video ref={video} className="aco-video" muted playsInline aria-label="Cámara para leer el código QR" />
}

// Lee un QR con la cámara, un tag con el celular, o cualquiera de los dos con lector USB (escribe y pulsa Enter).
// También se puede escribir el código o elegirlo de la lista.
// options: [{ code, text }]. onCode devuelve un mensaje si el código no sirve
export function Scanner({ label, placeholder, options, listLabel, onCode }) {
  const [text, setText] = useState('')
  const [camera, setCamera] = useState(false)
  const [error, setError] = useState('')

  const read = (value) => {
    // Si es el número de un tag, se cambia por el código de su carnet o saco
    const code = tagCodes[cleanTag(value)] ?? value.trim().toUpperCase()
    setCamera(false)
    if (!code) return setError('Escribe el código.')
    const problem = onCode(code)
    setError(problem || '')
    if (!problem) setText('')
  }

  const toggleCamera = () => {
    if (!navigator.mediaDevices?.getUserMedia) {
      return setError('La cámara solo funciona con https o en localhost. Escribe el código o usa un lector USB.')
    }
    setError('')
    setCamera(!camera)
  }

  return (
    <div className="aco-scanner">
      {camera && (
        <Camera
          onCode={read}
          onFail={(message) => {
            setCamera(false)
            setError(message)
          }}
        />
      )}
      <div className="aco-code">
        <label className="com-field">
          <span>{label}</span>
          <input
            type="text"
            value={text}
            placeholder={placeholder}
            maxLength={40}
            autoComplete="off"
            aria-invalid={Boolean(error)}
            onChange={(e) => {
              setText(e.target.value)
              setError('')
            }}
            onKeyDown={(e) => {
              if (e.key !== 'Enter') return
              e.preventDefault()
              read(text)
            }}
          />
        </label>
        <button type="button" className="ges-btn ges-btn--line" onClick={() => read(text)}>
          Usar
        </button>
        <button type="button" className="ges-btn" onClick={toggleCamera}>
          <Icon name="camera" size={18} /> {camera ? 'Cerrar cámara' : 'Escanear QR'}
        </button>
        <TagButton onTag={read} onError={setError} />
      </div>
      <p className="com-error" role="alert">
        {error}
      </p>
      <label className="com-field">
        <span>{listLabel}</span>
        <select value="" onChange={(e) => read(e.target.value)}>
          <option value="" disabled>
            {options.length ? 'Elegir de la lista' : 'No hay ninguno disponible'}
          </option>
          {options.map((o) => (
            <option key={o.code} value={o.code}>
              {o.text ? `${o.text} · ${o.code}` : o.code}
            </option>
          ))}
        </select>
      </label>
    </div>
  )
}
