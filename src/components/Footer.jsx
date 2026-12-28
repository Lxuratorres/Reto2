import './Footer.css'

const columns = [
  {
    title: 'Plataforma',
    links: [
      { href: '#mapa', label: 'Mapa de zonas' },
      { href: '#premios', label: 'Beneficios' },
      { href: '#como-funciona', label: 'Empresas' },
    ],
  },
  {
    title: 'Comunidad',
    links: [
      { href: '#como-funciona', label: 'Nosotros' },
      { href: '#participa', label: 'Cómo participar' },
      { href: '#participa', label: 'Únete como reciclador' },
    ],
  },
]

export default function Footer() {
  return (
    <footer className="footer" id="pie">
      <div className="footer-top">
        <div>
          <a className="logo" href="#inicio">
            <img src="/logo.webp" alt="Heroica Verde" width="510" height="160" />
          </a>
          <p className="footer-quote">
            “Cada botella que recoges es un pedazo de mar que le devolvemos a
            La Heroica.”
          </p>
        </div>

        <nav className="footer-nav" aria-label="Pie de página">
          {columns.map((c) => (
            <div key={c.title}>
              <h3>{c.title}</h3>
              <ul>
                {c.links.map((l) => (
                  <li key={l.label}>
                    <a href={l.href}>{l.label}</a>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </nav>
      </div>

      <div className="footer-word" aria-hidden="true">
        HEROICA VERDE
      </div>

      <div className="footer-legal">
        <span>
          © 2026 <strong>CODNOVA</strong>. Todos los derechos reservados.
        </span>
        <span>
          Heroica Verde es un proyecto de CODNOVA · Cartagena de Indias,
          Colombia
        </span>
      </div>
    </footer>
  )
}
