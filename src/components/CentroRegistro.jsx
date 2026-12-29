import { useState } from 'react'
import { registerCenter } from '../data/centrosApi'
import { startSession } from './panel/session'
import './panel/Panel.css'
import './panel/Gestion.css'
import './panel/Centro.css'

const fields = [
  ['nombre', 'Nombre del centro', { placeholder: 'Centro de Aprovechamiento Manga', minLength: 3, maxLength: 120 }],
  ['nit', 'NIT', { placeholder: '900123456-7', inputMode: 'numeric', maxLength: 14 }],
  ['direccion', 'Dirección', { placeholder: 'Calle 25 # 10-20, Manga', minLength: 5, maxLength: 160 }],
  ['horario', 'Horario de atención', { placeholder: 'Lunes a sábado, 7 a. m. a 5 p. m.', minLength: 3, maxLength: 80 }],
  ['materiales', 'Materiales que reciben', { placeholder: 'PET, HDPE, PP', minLength: 2, maxLength: 160 }],
]
const person = [
  ['representante', 'Representante legal', { autoComplete: 'name', minLength: 3, maxLength: 120 }],
  ['documento', 'Cédula del representante', { inputMode: 'numeric', autoComplete: 'off', maxLength: 14 }],
  ['celular', 'Celular', { type: 'tel', placeholder: '3001234567', autoComplete: 'tel', maxLength: 14 }],
  ['correo', 'Correo', { type: 'email', placeholder: 'centro@ejemplo.com', autoComplete: 'email' }],
  ['password', 'Contraseña', { type: 'password', autoComplete: 'new-password', minLength: 8, maxLength: 72, placeholder: 'Mínimo 8 caracteres' }],
]
const documents = [
  ['rut', 'RUT', true],
  ['camara_comercio', 'Certificado de Cámara de Comercio', true],
  ['cedula_representante', 'Cédula del representante legal', true],
  ['registro_eca', 'Registro como estación de clasificación y aprovechamiento (ECA)'],
  ['uso_suelo', 'Concepto de uso del suelo'],
  ['calibracion_bascula', 'Certificado de calibración de la báscula'],
]

const Input = ([name, label, props]) => (
  <label key={name} className="com-field">
    <span>{label}</span>
    <input name={name} type="text" required {...props} />
  </label>
)

// Inscripción pública de un centro de aprovechamiento (#registro-centro)
export default function CentroRegistro() {
  const [place, setPlace] = useState(null)
  const [placeNote, setPlaceNote] = useState('Opcional. Úsala si estás en el centro ahora.')
  const [sending, setSending] = useState(false)
  const [error, setError] = useState('')

  const locate = () => {
    if (!navigator.geolocation) return setPlaceNote('Este navegador no da la ubicación.')
    setPlaceNote('Buscando la ubicación…')
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setPlace({ lat: coords.latitude.toFixed(6), lng: coords.longitude.toFixed(6) })
        setPlaceNote('Ubicación guardada.')
      },
      () => setPlaceNote('No pudimos obtener la ubicación. Puedes seguir sin ella.'),
      { enableHighAccuracy: true, timeout: 10000 },
    )
  }

  const onSubmit = async (e) => {
    e.preventDefault()
    setSending(true)
    setError('')
    try {
      const session = await registerCenter(e.currentTarget)
      startSession({
        role: session.usuario.rol,
        name: session.usuario.nombre.split(/\s+/)[0],
        token: session.access_token,
        expiresIn: session.expira_en,
      })
      window.location.hash = 'acopio/centro'
    } catch (err) {
      setError(err.message)
      setSending(false)
    }
  }

  return (
    <div className="com cen-page">
      <main>
        <a className="logo" href="#inicio">
          <img src="/logo.webp" alt="Heroica Verde, ir al inicio" width="510" height="160" />
        </a>
        <header>
          <a className="com-link" href="#registro">
            ← Otro tipo de cuenta
          </a>
          <h1>Inscribe tu centro de aprovechamiento</h1>
          <p>El administrador revisa tus documentos. Cuando te apruebe, podrás recibir material, pagar y vender lotes.</p>
        </header>
        <form className="cen-stack" onSubmit={onSubmit}>
          <section className="com-card cen-stack">
            <h2>El centro</h2>
            <div className="cen-form">
              {fields.map(Input)}
              <div className="cen-stack">
                <button type="button" className="ges-btn ges-btn--line" onClick={locate}>
                  {place ? 'Actualizar ubicación' : 'Usar mi ubicación'}
                </button>
                <small className="cen-muted" role="status">
                  {placeNote}
                </small>
                {place && (
                  <>
                    <input type="hidden" name="latitud" value={place.lat} />
                    <input type="hidden" name="longitud" value={place.lng} />
                  </>
                )}
              </div>
            </div>
          </section>
          <section className="com-card cen-stack">
            <h2>Quién responde por él</h2>
            <div className="cen-form">{person.map(Input)}</div>
          </section>
          <section className="com-card cen-stack">
            <h2>Documentos</h2>
            <p className="com-help">PDF, JPG o PNG de hasta 10 MB. Solo los ven tu centro y el administrador.</p>
            <div className="cen-form">
              {documents.map(([name, label, required]) => (
                <label key={name} className="cen-file">
                  <span>{label}</span>
                  <input type="file" name={name} accept=".pdf,.jpg,.jpeg,.png" required={required} />
                  <small>{required ? 'Obligatorio' : 'Opcional, ayuda a que te aprueben'}</small>
                </label>
              ))}
            </div>
          </section>
          <label className="cen-row">
            <input type="checkbox" name="acepta_terminos" required />
            <span>Acepto los términos y la política de tratamiento de datos.</span>
          </label>
          {error && (
            <p className="com-error" role="alert">
              {error}
            </p>
          )}
          <button type="submit" className="ges-btn" disabled={sending}>
            {sending ? 'Enviando documentos…' : 'Enviar inscripción'}
          </button>
        </form>
      </main>
    </div>
  )
}
