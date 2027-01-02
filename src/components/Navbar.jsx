import { useEffect, useRef, useState } from 'react'
import { startPages } from '../data/cuentas'
import './Navbar.css'

const links = [
  { href: '#plasticos', label: 'Plásticos' },
  { href: '#mapa', label: 'Mapa mundial' },
  { href: '#premios', label: 'Retos y Reportes' },
  { href: '#mamonal', label: 'Empresas' },
  { href: '#actores', label: 'Nosotros' },
  { href: '#registro/reciclador', label: 'Únete como reciclador' },
]

// Apartados de fondo claro: ahí la barra usa letras oscuras
const lightScreens = ['inicio', 'actores', 'mapa', 'hotel', 'mamonal', 'premios']

export default function Navbar({ current = 'inicio', user = null }) {
  const [open, setOpen] = useState(false)
  // Posición de la pastilla que sigue al cursor
  const [pill, setPill] = useState({ x: 0, w: 0, on: false })

  // Con sesión abierta, el botón lleva al panel de su rol
  const panel = user && `#${startPages[user.role] ?? 'login'}`

  const boton = useRef(null)
  const closeMenu = () => setOpen(false)

  // Con el menú abierto, el teclado no se va a la página de atrás y Escape lo cierra
  useEffect(() => {
    if (!open) return
    const pagina = document.querySelector('main')
    if (pagina) pagina.inert = true
    const alPulsar = (e) => {
      if (e.key !== 'Escape') return
      setOpen(false)
      boton.current?.focus()
    }
    const ancha = window.matchMedia('(min-width: 1000px)')
    const alCrecer = () => ancha.matches && setOpen(false)
    window.addEventListener('keydown', alPulsar)
    ancha.addEventListener('change', alCrecer)
    return () => {
      if (pagina) pagina.inert = false
      window.removeEventListener('keydown', alPulsar)
      ancha.removeEventListener('change', alCrecer)
    }
  }, [open])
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
        <img src="/logo-heroica-verde-120.webp" alt="" width="40" height="40" />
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
          <a className="register" href={panel} title="Ir a mi panel">
            <span className="visually-hidden">Ir a mi panel: </span>
            <span className="register-name">{user.name || 'Mi panel'}</span>
          </a>
        ) : (
          <>
            <a
              className="icon-link"
              href="#login"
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
        ref={boton}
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
          <a href={panel} className="mobile-register" onClick={closeMenu}>
            Ir a mi panel
          </a>
        ) : (
          <>
            <a href="#login" className="mobile-auth" onClick={closeMenu}>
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
