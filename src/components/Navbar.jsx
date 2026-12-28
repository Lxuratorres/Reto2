import { useState } from 'react'
import './Navbar.css'

const links = [
  { href: '#mapa', label: 'Mapa mundial' },
  { href: '#premios', label: 'Beneficios' },
  { href: '#mamonal', label: 'Empresas' },
  { href: '#como-funciona', label: 'Nosotros' },
  { href: '#registro-reciclador', label: 'Únete como reciclador' },
]

// Apartados de fondo claro: ahí la barra usa letras oscuras
const lightScreens = [
  'mapa',
  'premios',
  'iniciar-sesion',
  'registro',
  'registro-reciclador',
  'mi-cuenta',
]

export default function Navbar({ current = 'inicio', user = null }) {
  const [open, setOpen] = useState(false)
  // Posición de la pastilla que sigue al cursor
  const [pill, setPill] = useState({ x: 0, w: 0, on: false })

  const closeMenu = () => setOpen(false)
  const movePill = (e) =>
    setPill({ x: e.currentTarget.offsetLeft, w: e.currentTarget.offsetWidth, on: true })
  const hidePill = () => setPill((p) => ({ ...p, on: false }))

  const isHere = (link) => (link.href === `#${current}` ? 'true' : undefined)

  return (
    <header
      className={[
        'navbar',
        current !== 'inicio' && 'navbar--scrolled',
        lightScreens.includes(current) && !open && 'navbar--light',
      ]
        .filter(Boolean)
        .join(' ')}
    >
      <a className="brand" href="#inicio" onClick={closeMenu}>
        <img src="/logo-heroica-verde.webp" alt="" width="40" height="40" />
        <span>Heroica Verde</span>
      </a>

      <nav
        className="navlinks"
        aria-label="Navegación principal"
        onPointerLeave={hidePill}
        onBlur={hidePill}
      >
        <span
          className="nav-pill"
          aria-hidden="true"
          style={{ width: pill.w, transform: `translateX(${pill.x}px)`, opacity: pill.on ? 1 : 0 }}
        />
        {links.map((link) => (
          <a
            key={link.label}
            href={link.href}
            aria-current={isHere(link)}
            onPointerEnter={movePill}
            onFocus={movePill}
          >
            {link.label}
          </a>
        ))}
      </nav>

      <div className="auth">
        {user ? (
          <a className="register" href="#mi-cuenta" title="Mi cuenta">
            <span className="visually-hidden">Mi cuenta: </span>
            <span className="register-name">{user.nombre}</span>
          </a>
        ) : (
          <>
            <a
              className="icon-link"
              href="#iniciar-sesion"
              aria-label="Iniciar sesión"
              title="Iniciar sesión"
            >
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <circle cx="12" cy="8" r="4" />
                <path d="M4 20.5c1-4 4.2-6 8-6s7 2 8 6" />
              </svg>
            </a>
            <a className="register" href="#registro">
              Registrarse
            </a>
          </>
        )}
      </div>

      <button
        className="menu-toggle"
        aria-controls="mobile-nav"
        aria-expanded={open}
        aria-label={open ? 'Cerrar menú' : 'Abrir menú'}
        onClick={() => setOpen((v) => !v)}
      >
        {open ? '✕' : '☰'}
      </button>

      <nav
        id="mobile-nav"
        className={`mobile-nav ${open ? 'open' : ''}`}
        aria-label="Navegación móvil"
      >
        {links.map((link) => (
          <a
            key={link.label}
            href={link.href}
            aria-current={isHere(link)}
            onClick={closeMenu}
          >
            {link.label}
          </a>
        ))}
        {user ? (
          <a href="#mi-cuenta" className="mobile-register" onClick={closeMenu}>
            Mi cuenta
          </a>
        ) : (
          <>
            <a href="#iniciar-sesion" className="mobile-auth" onClick={closeMenu}>
              Iniciar sesión
            </a>
            <a href="#registro" className="mobile-register" onClick={closeMenu}>
              Registrarse
            </a>
          </>
        )}
      </nav>
    </header>
  )
}
