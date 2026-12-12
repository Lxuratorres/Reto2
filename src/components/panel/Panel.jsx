import { useEffect } from 'react'
import Icon from './Icon'
import { endSession, getSession } from './session'
import './Panel.css'

// Marco de las vistas que van después del login: menú, usuario y contenido.
// menu: [{ id, label, short, icon, count }]; shortcut reemplaza el menú en el celular.
export default function Panel({ base, role, menu, current, shortcut, className = '', children }) {
  const name = getSession()?.name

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
          <span>
            <b>{name ? `Hola, ${name}` : role}</b>
            <a href="#inicio" onClick={endSession}>
              Salir
            </a>
          </span>
        </div>
      </header>

      <main className={`com-main com-main--${current}`}>{children}</main>
    </div>
  )
}
