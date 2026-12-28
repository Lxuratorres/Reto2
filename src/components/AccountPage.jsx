import { useState } from 'react'
import { entrar, registrar, roles } from '../data/cuentas'
import './AccountPage.css'

function revisar({ nombre, correo, clave }, esRegistro) {
  const e = {}
  if (esRegistro && !nombre.trim()) e.nombre = 'Escribe un nombre.'
  if (!correo.trim()) e.correo = 'Escribe tu correo.'
  else if (!/^\S+@\S+\.\S+$/.test(correo.trim())) {
    e.correo = 'Revisa el correo: debe ser como nombre@correo.com.'
  }
  if (!clave) e.clave = 'Escribe tu contraseña.'
  else if (esRegistro && clave.length < 8) e.clave = 'Usa al menos 8 caracteres.'
  return e
}

function Field({ id, label, error, hint, children, ...input }) {
  const note = error ?? hint
  return (
    <div className="field">
      <label htmlFor={`cuenta-${id}`}>{label}</label>
      <div className="field-box">
        <input
          id={`cuenta-${id}`}
          name={id}
          aria-invalid={error ? true : undefined}
          aria-describedby={note ? `cuenta-${id}-nota` : undefined}
          {...input}
        />
        {children}
      </div>
      {note && (
        <p id={`cuenta-${id}-nota`} className={error ? 'field-error' : 'field-hint'}>
          {note}
        </p>
      )}
    </div>
  )
}

function AccountForm({ mode, onUser }) {
  const esRegistro = mode !== 'iniciar-sesion'
  const [data, setData] = useState({ nombre: '', correo: '', clave: '', rol: 'reciclador' })
  const [errors, setErrors] = useState({})
  const [visible, setVisible] = useState(false)
  const [busy, setBusy] = useState(false)

  const change = (e) => {
    const { name, value } = e.target
    setData((d) => ({ ...d, [name]: value }))
    setErrors((x) => ({ ...x, [name]: undefined, general: undefined }))
  }

  const submit = async (e) => {
    e.preventDefault()
    if (busy) return
    const form = e.currentTarget
    const fail = (found) => {
      setErrors(found)
      form.elements[Object.keys(found)[0]]?.focus()
    }
    const found = revisar(data, esRegistro)
    if (Object.keys(found).length) return fail(found)

    setBusy(true)
    try {
      const { usuario, error } = await (esRegistro ? registrar(data) : entrar(data))
      if (error) fail({ [error.campo]: error.texto })
      else onUser(usuario)
    } catch {
      setErrors({
        general: 'Este navegador no permite guardar la cuenta. Prueba en una ventana normal, no privada.',
      })
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <h1>{esRegistro ? 'Crea tu cuenta' : 'Qué bueno verte'}</h1>
      <p className="account-lead">
        {esRegistro
          ? 'Súmate a quienes recogen, separan y transforman el plástico en Cartagena.'
          : 'Entra con el correo que usaste al registrarte.'}
      </p>

      <form onSubmit={submit} noValidate>
        {esRegistro && (
          <fieldset className="roles">
            <legend>Me registro como</legend>
            <div className="roles-row">
              {roles.map((r) => (
                <label key={r.id}>
                  <input
                    type="radio"
                    name="rol"
                    value={r.id}
                    checked={data.rol === r.id}
                    onChange={change}
                  />
                  <span>{r.label}</span>
                </label>
              ))}
            </div>
          </fieldset>
        )}

        {esRegistro && (
          <Field
            id="nombre"
            label={
              { empresa: 'Nombre de la empresa', comunidad: 'Nombre de la comunidad' }[data.rol] ??
              'Nombre completo'
            }
            autoComplete={data.rol === 'reciclador' ? 'name' : 'organization'}
            maxLength={80}
            value={data.nombre}
            onChange={change}
            error={errors.nombre}
          />
        )}
        <Field
          id="correo"
          label="Correo"
          type="email"
          autoComplete="email"
          value={data.correo}
          onChange={change}
          error={errors.correo}
        />
        <Field
          id="clave"
          label="Contraseña"
          type={visible ? 'text' : 'password'}
          autoComplete={esRegistro ? 'new-password' : 'current-password'}
          value={data.clave}
          onChange={change}
          error={errors.clave}
          hint={esRegistro ? 'Mínimo 8 caracteres.' : undefined}
        >
          <button type="button" className="field-show" onClick={() => setVisible((v) => !v)}>
            {visible ? 'Ocultar' : 'Mostrar'}
          </button>
        </Field>

        {errors.general && (
          <p className="field-error" role="alert">
            {errors.general}
          </p>
        )}
        <button type="submit" className="account-button" disabled={busy}>
          {esRegistro ? 'Crear cuenta' : 'Iniciar sesión'}
        </button>
      </form>

      <p className="account-switch">
        {esRegistro ? '¿Ya tienes cuenta? ' : '¿Aún no tienes cuenta? '}
        <a href={esRegistro ? '#iniciar-sesion' : '#registro'}>
          {esRegistro ? 'Inicia sesión' : 'Regístrate'}
        </a>
      </p>
      <p className="account-note">
        Versión de prueba: se guarda solo en este navegador.
      </p>
    </>
  )
}

const destinos = {
  reciclador: [
    ['#premios', 'Ver los premios por reciclar'],
    ['#mapa', 'Explorar el mapa mundial'],
  ],
  comunidad: [
    ['#como-funciona', 'Conocer cómo trabajamos'],
    ['#premios', 'Ver los premios por reciclar'],
  ],
  empresa: [
    ['#mamonal', 'Ver el recorrido hasta Mamonal'],
    ['#mapa', 'Explorar el mapa mundial'],
  ],
}

function MyAccount({ user, onSignOut }) {
  return (
    <>
      <h1>Hola, {user.nombre}</h1>
      <p className="account-lead">Tu cuenta está lista. Estos son tus datos.</p>
      <dl className="account-data">
        <div>
          <dt>Tipo de cuenta</dt>
          <dd>{roles.find((r) => r.id === user.rol)?.label}</dd>
        </div>
        <div>
          <dt>Correo</dt>
          <dd>{user.correo}</dd>
        </div>
      </dl>
      <nav className="account-links" aria-label="Sigue por aquí">
        {(destinos[user.rol] ?? destinos.reciclador).map(([href, text]) => (
          <a key={href} href={href}>
            {text}
          </a>
        ))}
      </nav>
      <button type="button" className="account-out" onClick={onSignOut}>
        Cerrar sesión
      </button>
    </>
  )
}

export default function AccountPage({ view, user, onUser, onSignOut }) {
  return (
    <div className="account">
      <div className="account-inner">
        <section className="account-panel">
          {view === 'mi-cuenta' ? (
            <MyAccount user={user} onSignOut={onSignOut} />
          ) : (
            <AccountForm key={view} mode={view} onUser={onUser} />
          )}
        </section>
        <img
          className="account-photo"
          src={view === 'iniciar-sesion' ? '/hero-fondo.webp' : '/playa-recicladores.webp'}
          alt=""
        />
      </div>
    </div>
  )
}
