import { useEffect } from 'react'
import Carey from './Carey'
import Icon from './Icon'
import { endSession, getSession } from './session'
import './Panel.css'

// Cómo se muestra el rol de la sesión debajo del nombre
const roleLabels = {
  admin: 'Administrador',
  acopio: 'Acopio',
  empresa: 'Empresa aliada',
  transformadora: 'Empresa transformadora',
  alcaldia: 'Alcaldía',
  comunidad: 'Comunidad',
}

// Marco de las vistas que van después del login: menú, usuario y contenido.
// menu: [{ id, label, short, icon, count }]; shortcut reemplaza el menú en el celular.
export default function Panel({ base, role, menu, current, shortcut, className = '', children }) {
  const session = getSession()
  const name = session?.name
  const roleLabel = roleLabels[session?.role] ?? role

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' })
  }, [current])

  return (
    <div className={`com com--${base} ${className}`}>
      <header className="com-side">
        <a className="logo" href="#inicio">
          <img src="/logo.webp" alt="Heroica Verde, ir al inicio" width="510" height="160" />
        </a>

        <nav className="com-menu" aria-label={role}>
          {menu.map((m) => (
            <a
              key={m.id}
              href={`#${base}/${m.id}`}
              aria-label={m.count ? `${m.label}: ${m.count}` : m.label}
              aria-current={m.id === current ? 'page' : undefined}
            >
              <Icon name={m.icon} />
              <span className="com-menu-long">{m.label}</span>
              <span className="com-menu-short">{m.short ?? m.label}</span>
              {m.count > 0 && <i className="com-count">{m.count}</i>}
            </a>
          ))}
        </nav>

        {shortcut && (
          <a className="com-shortcut" href={`#${base}/${shortcut.id}`}>
            <Icon name={shortcut.icon} size={16} />
            {shortcut.label}
          </a>
        )}

        <div className="com-user">
          <i aria-hidden="true">{(name || role)[0].toUpperCase()}</i>
          <span className="com-user-text">
            <b>{name ? `Hola, ${name}` : role}</b>
            <small>Rol: {roleLabel}</small>
          </span>
          <a className="com-exit" href="#login" onClick={endSession}>
            <Icon name="exit" size={18} />
            <span className="com-exit-long">Cerrar sesión</span>
            <span className="com-exit-short">Salir</span>
          </a>
        </div>
      </header>

      <main className={`com-main com-main--${current}`}>{children}</main>
      <Carey role={session?.role ?? base} />
    </div>
  )
}
