import { useState, useEffect } from 'react'
import './Navbar.css'

const links = [
  { href: '#mapa', label: 'Mapa de zonas' },
  { href: '#como-funciona', label: 'Beneficios' },
  { href: '#como-funciona', label: 'Empresas' },
  { href: '#impacto', label: 'Nosotros' },
  { href: '#premios', label: 'Únete como reciclador' },
]

export default function Navbar({ solid = false }) {
  const [open, setOpen] = useState(false)
  const [scrolled, setScrolled] = useState(false)

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 40)
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  const closeMenu = () => setOpen(false)

  return (
    <header className={`navbar ${scrolled || solid ? 'navbar--scrolled' : ''}`}>
      <a className="brand" href="#inicio" onClick={closeMenu}>
        <span className="brand-mark" aria-hidden="true">♻</span>
        Heroica Verde
      </a>

      <nav className="navlinks" aria-label="Navegación principal">
        {links.map((link) => (
          <a key={link.label} href={link.href}>
            {link.label}
          </a>
        ))}
      </nav>

      <div className="auth">
        <a className="login" href="#como-funciona">
          Iniciar sesión
        </a>
        <a className="register" href="#como-funciona">
          Registrarse
        </a>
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
          <a key={link.label} href={link.href} onClick={closeMenu}>
            {link.label}
          </a>
        ))}
        <a href="#como-funciona" className="mobile-auth" onClick={closeMenu}>
          Iniciar sesión
        </a>
        <a href="#como-funciona" className="mobile-register" onClick={closeMenu}>
          Registrarse
        </a>
      </nav>
    </header>
  )
}
