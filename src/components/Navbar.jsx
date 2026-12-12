import { useState, useEffect } from 'react'
import './Navbar.css'

const links = [
  { href: '#mapa', label: 'Mapa de zonas' },
  { href: '#premios', label: 'Beneficios' },
  { href: '#como-funciona', label: 'Empresas' },
  { href: '#como-funciona', label: 'Nosotros' },
  { href: '#participa', label: 'Únete como reciclador' },
]

export default function Navbar() {
  const [open, setOpen] = useState(false)
  const [scrolled, setScrolled] = useState(false)

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 40)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  const closeMenu = () => setOpen(false)

  return (
    <header className={`navbar ${scrolled ? 'navbar--scrolled' : ''}`}>
      <a className="brand logo" href="#inicio" onClick={closeMenu}>
        <img src="/logo.webp" alt="Heroica Verde" width="510" height="160" />
      </a>

      <nav className="navlinks" aria-label="Navegación principal">
        {links.map((link) => (
          <a key={link.label} href={link.href}>
            {link.label}
          </a>
        ))}
      </nav>

      <div className="auth">
        <a className="login" href="#login">
          Iniciar sesión
        </a>
        <a className="register" href="#registro">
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
        <a href="#login" className="mobile-auth" onClick={closeMenu}>
          Iniciar sesión
        </a>
        <a href="#registro" className="mobile-register" onClick={closeMenu}>
          Registrarse
        </a>
      </nav>
    </header>
  )
}
