import { useEffect, useRef, useState } from 'react'
import { zonePoints } from '../data/mapPoints'
import { api } from '../api'
import { startSession } from './panel/session'
import './AuthPage.css'

const roles = [
  { id: 'comunidad', label: 'Comunidad' },
  { id: 'reciclador', label: 'Reciclador' },
  { id: 'acopio', label: 'Centro' }, // tiene su propio formulario: #registro-centro
  { id: 'empresa', label: 'Empresa' },
  { id: 'alcaldia', label: 'Alcaldía' },
]

// Textos del registro que cambian según quién se registra
const signupText = {
  comunidad: {
    name: ['Nombre completo', 'Ana María Pérez'],
    doc: ['Cédula', '1.047.000.000'],
    email: 'Correo (opcional)',
    zone: 'Barrio o zona donde vives',
  },
  reciclador: {
    name: ['Nombre completo', 'Ana María Pérez'],
    doc: ['Cédula', '1.047.000.000'],
    email: 'Correo (opcional)',
    zone: 'Barrio o zona donde recoges',
  },
  empresa: {
    name: ['Nombre de la empresa', 'Empresa S.A.S.'],
    doc: ['NIT', '900.000.000-0'],
    email: 'Correo',
    zone: 'Barrio o zona de la empresa',
  },
  alcaldia: {
    name: ['Nombre completo', 'Ana María Pérez'],
    doc: ['Cédula', '1.047.000.000'],
    email: 'Correo institucional',
    zone: 'Barrio o zona a cargo',
  },
}

const zones = [...new Set(zonePoints.map((p) => p[3]))].sort((a, b) => a.localeCompare(b, 'es'))

const digits = (v) => v.replace(/\D/g, '')
const isEmail = (v) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)
const isPhone = (v) => /^[\d\s()+-]+$/.test(v) && /^(57)?3\d{9}$/.test(digits(v))

function validate(isLogin, role, data) {
  const e = {}
  if (isLogin) {
    if (!isEmail(data.user) && !isPhone(data.user)) e.user = 'Escribe un correo o celular válido.'
    if (!data.password) e.password = 'Escribe tu contraseña.'
    return e
  }
  const [min, max] = role === 'empresa' ? [9, 10] : [6, 10]
  const doc = digits(data.doc).length
  if (data.name.length < 3) e.name = 'Escribe el nombre.'
  if (doc < min || doc > max) e.doc = `Revisa el número: debe tener de ${min} a ${max} dígitos.`
  if (!isPhone(data.phone)) e.phone = 'Escribe un celular de 10 dígitos.'
  const emailOptional = role === 'reciclador' || role === 'comunidad'
  if (data.email ? !isEmail(data.email) : !emailOptional) e.email = 'Escribe un correo válido.'
  if (!data.zone) e.zone = 'Selecciona un barrio o zona.'
  if (data.password.length < 8) e.password = 'Usa mínimo 8 caracteres.'
  if (!data.terms) e.terms = 'Debes aceptar para crear la cuenta.'
  return e
}

function Field({ name, label, error, wide, children, ...input }) {
  const id = `auth-${name}`
  const a11y = {
    id,
    name,
    'aria-invalid': Boolean(error),
    'aria-describedby': error ? `${id}-error` : undefined,
  }
  return (
    <div className={`auth-field ${wide ? 'auth-field--wide' : ''}`}>
      <label htmlFor={id}>{label}</label>
      {children ? children(a11y) : <input {...a11y} {...input} />}
      {error && (
        <small className="auth-error" id={`${id}-error`}>
          {error}
        </small>
      )}
    </div>
  )
}

export default function AuthPage({ mode, view }) {
  const isLogin = mode === 'login'
  const formRef = useRef(null)
  const [role, setRole] = useState(view === 'reciclador' ? 'reciclador' : 'comunidad')
  const [centers, setCenters] = useState([])
  const [showPassword, setShowPassword] = useState(false)
  const [errors, setErrors] = useState({})
  const [message, setMessage] = useState('')
  const [sending, setSending] = useState(false)
  const text = signupText[role]

  // Centros aprobados, para que la persona recicladora elija el suyo (si falla, puede hacerlo después desde su panel)
  useEffect(() => {
    if (!isLogin && role === 'reciclador') api('/centros').then(setCenters).catch(() => {})
  }, [isLogin, role])

  const onSubmit = async (e) => {
    e.preventDefault()
    const data = Object.fromEntries(
      [...new FormData(e.currentTarget)].map(([k, v]) => [k, k === 'password' ? v : v.trim()]),
    )
    const found = validate(isLogin, role, data)
    setErrors(found)
    setMessage('')
    const first = Object.keys(found)[0]
    if (first) {
      formRef.current.elements[first].focus()
      return
    }
    // El registro público crea cuentas de comunidad y de recicladores; las demás las crea el administrador
    if (!isLogin && !['comunidad', 'reciclador'].includes(role)) {
      setMessage('Las cuentas de empresa y alcaldía las crea el administrador de Heroica Verde.')
      return
    }

    setSending(true)
    try {
      const sesion = isLogin
        ? await api('/auth/login', {
            method: 'POST',
            body: { usuario: data.user, password: data.password, recordarme: Boolean(data.remember) },
          })
        : await api(role === 'reciclador' ? '/auth/registro-reciclador' : '/auth/registro', {
            method: 'POST',
            body: {
              nombre: data.name,
              documento: data.doc,
              celular: data.phone,
              correo: data.email || null,
              barrio: data.zone,
              password: data.password,
              acepta_terminos: Boolean(data.terms),
              ...(role === 'reciclador' && { carnet: data.card || null, acopio_id: data.center || null }),
            },
          })
      const { usuario } = sesion
      startSession({
        role: usuario.rol,
        // A las personas se les saluda por su primer nombre; a las empresas, por el nombre completo
        name: usuario.rol === 'empresa' ? usuario.nombre : usuario.nombre.split(/\s+/)[0],
        token: sesion.access_token,
        expiresIn: sesion.expira_en,
        remember: isLogin && Boolean(data.remember),
        mustChangePassword: usuario.debe_cambiar_password,
      })
      window.location.hash = sesion.pagina_inicio
    } catch (error) {
      setMessage(error.message)
    } finally {
      setSending(false)
    }
  }

  // Al corregir un campo se quita su error
  const onChange = (e) => {
    const { name } = e.target
    setMessage('')
    setErrors(({ [name]: _, ...rest }) => rest)
  }

  const changeRole = (id) => {
    if (id === 'acopio') {
      window.location.hash = 'registro-centro'
      return
    }
    setRole(id)
    setErrors({})
  }

  const password = (
    <Field name="password" label="Contraseña" error={errors.password} wide>
      {(a11y) => (
        <div className="auth-password">
          <input
            {...a11y}
            type={showPassword ? 'text' : 'password'}
            placeholder={isLogin ? '••••••••' : 'Mínimo 8 caracteres'}
            autoComplete={isLogin ? 'current-password' : 'new-password'}
          />
          <button
            type="button"
            aria-label={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
            onClick={() => setShowPassword((v) => !v)}
          >
            {showPassword ? 'Ocultar' : 'Mostrar'}
          </button>
        </div>
      )}
    </Field>
  )

  return (
    <main className={`auth-page auth-page--${mode}`}>
      <div className="auth-photo">
        <img src="/portada/1.webp" alt="" />
        <a className="auth-brand logo" href="#inicio">
          <img src="/logo.webp" alt="Heroica Verde" width="510" height="160" />
        </a>
        <div className="auth-photo-text">
          <p className="auth-slogan">
            {isLogin ? (
              <>
                Lo que recoges,
                <br />
                vuelve a valer.
              </>
            ) : (
              <>
                Súmate a quienes
                <br />
                limpian La Heroica.
              </>
            )}
          </p>
          {isLogin ? (
            <p className="auth-photo-extra">
              Cada kilo verificado se convierte en beneficio para ti y en playas
              más limpias para Cartagena.
            </p>
          ) : (
            <div className="auth-photo-extra auth-photo-stats">
              <span>
                <strong>2K+</strong>
                recicladores activos
              </span>
              <span>
                <strong>20K+</strong>
                kg recuperados
              </span>
            </div>
          )}
        </div>
      </div>

      <div className="auth-side">
        <form className="auth-form" ref={formRef} onSubmit={onSubmit} onChange={onChange} noValidate>
          <a className="auth-back" href="#inicio">
            ← Volver al inicio
          </a>
          <h1>{isLogin ? 'Bienvenido de nuevo' : 'Crea tu cuenta'}</h1>
          <p className="auth-intro">
            {isLogin
              ? 'Ingresa para ver tus kilos, tus beneficios y los puntos de acopio cercanos.'
              : 'Es gratis y toma menos de 2 minutos. Empieza a sumar kilos y beneficios desde hoy.'}
          </p>

          {!isLogin && (
            <fieldset className="auth-roles">
              <legend className="visually-hidden">Tipo de cuenta</legend>
              {roles.map((r) => (
                <label key={r.id}>
                  <input
                    type="radio"
                    name="role"
                    value={r.id}
                    checked={role === r.id}
                    onChange={() => changeRole(r.id)}
                  />
                  <span>{r.label}</span>
                </label>
              ))}
            </fieldset>
          )}

          <div className="auth-fields">
            {isLogin ? (
              <>
                <Field
                  name="user"
                  label="Correo o celular"
                  placeholder="tucorreo@ejemplo.com"
                  autoComplete="username"
                  error={errors.user}
                  wide
                />
                {password}
              </>
            ) : (
              <>
                <Field
                  name="name"
                  label={text.name[0]}
                  placeholder={text.name[1]}
                  autoComplete={role === 'empresa' ? 'organization' : 'name'}
                  error={errors.name}
                />
                <Field
                  name="doc"
                  label={text.doc[0]}
                  placeholder={text.doc[1]}
                  inputMode="numeric"
                  autoComplete="off"
                  error={errors.doc}
                />
                <Field
                  name="phone"
                  label="Celular"
                  type="tel"
                  placeholder="300 000 0000"
                  autoComplete="tel"
                  error={errors.phone}
                />
                <Field
                  name="email"
                  label={text.email}
                  type="email"
                  placeholder="tucorreo@ejemplo.com"
                  autoComplete="email"
                  error={errors.email}
                />
                <Field name="zone" label={text.zone} error={errors.zone} wide>
                  {(a11y) => (
                    <select {...a11y} defaultValue="">
                      <option value="" disabled>
                        Selecciona tu barrio
                      </option>
                      {zones.map((z) => (
                        <option key={z}>{z}</option>
                      ))}
                      {role === 'reciclador' && <option>Otro</option>}
                    </select>
                  )}
                </Field>
                {role === 'reciclador' && (
                  <>
                    <Field name="center" label="Centro de acopio (opcional)">
                      {(a11y) => (
                        <select {...a11y} defaultValue="">
                          <option value="">Por mi cuenta, por ahora</option>
                          {centers.map((c) => (
                            <option key={c.id} value={c.id}>
                              {c.nombre}
                            </option>
                          ))}
                        </select>
                      )}
                    </Field>
                    <Field
                      name="card"
                      label="Carnet, si ya tienes uno"
                      placeholder="ID-REC-102"
                      autoComplete="off"
                      maxLength={20}
                    />
                  </>
                )}
                {password}
              </>
            )}
          </div>

          {isLogin ? (
            <div className="auth-row">
              <label className="auth-check">
                <input type="checkbox" name="remember" defaultChecked />
                <span>Recordarme</span>
              </label>
              <button
                type="button"
                className="auth-link"
                onClick={() => setMessage('La recuperación de contraseña todavía no está disponible.')}
              >
                ¿Olvidaste tu contraseña?
              </button>
            </div>
          ) : (
            <div className="auth-row">
              <label className="auth-check">
                <input
                  type="checkbox"
                  name="terms"
                  aria-invalid={Boolean(errors.terms)}
                  aria-describedby={errors.terms ? 'auth-terms-error' : undefined}
                />
                <span>
                  Acepto los <b>términos y condiciones</b> y la{' '}
                  <b>política de tratamiento de datos</b>.
                  {errors.terms && (
                    <small className="auth-error" id="auth-terms-error">
                      {errors.terms}
                    </small>
                  )}
                </span>
              </label>
            </div>
          )}

          <button type="submit" className="auth-submit" disabled={sending}>
            {sending ? 'Un momento…' : isLogin ? 'Iniciar sesión' : 'Crear cuenta'}
          </button>

          <p className="auth-message" role="status">
            {message}
          </p>

          <p className="auth-switch">
            {isLogin ? '¿Aún no tienes cuenta? ' : '¿Ya tienes cuenta? '}
            <a href={isLogin ? '#registro' : '#login'}>{isLogin ? 'Regístrate' : 'Inicia sesión'}</a>
          </p>
        </form>

        <p className="auth-legal">© 2026 CODNOVA. Todos los derechos reservados.</p>
      </div>
    </main>
  )
}
