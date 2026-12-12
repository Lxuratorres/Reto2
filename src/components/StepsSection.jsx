import './StepsSection.css'

const steps = [
  {
    num: '01',
    tag: '2 minutos',
    title: 'Regístrate como reciclador',
    desc: 'Crea tu cuenta gratis con tu cédula y tu número de celular.',
    href: '#registro',
    theme: 'dark',
    icon: (
      <>
        <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
        <circle cx="9" cy="7" r="4" />
        <path d="M19 8v6M22 11h-6" />
      </>
    ),
  },
  {
    num: '02',
    tag: 'Foto + GPS',
    title: 'Recolecta y reporta',
    desc: 'Recoge plástico en playas y caños y toma una foto del punto: la app guarda la ubicación.',
    href: '#mapa',
    theme: 'yellow',
    icon: (
      <>
        <path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3z" />
        <circle cx="12" cy="13" r="3" />
      </>
    ),
  },
  {
    num: '03',
    tag: 'Pesaje verificado',
    title: 'Entrega en el punto de acopio',
    desc: 'Pesamos tu material y le asignamos un código QR que lo sigue hasta la industria.',
    href: '#mapa',
    theme: 'white',
    icon: (
      <>
        <path d="m16 16 3-8 3 8c-.87.65-1.92 1-3 1s-2.13-.35-3-1ZM2 16l3-8 3 8c-.87.65-1.92 1-3 1s-2.13-.35-3-1Z" />
        <path d="M7 21h10M12 3v18M3 7h2c2 0 5-1 7-2 2 1 5 2 7 2h2" />
      </>
    ),
  },
  {
    num: '04',
    tag: 'Tú eliges',
    title: 'Recibe tu beneficio',
    desc: 'Cambia tus kilos por dinero, bonos, mercado, ropa o datos móviles.',
    href: '#premios',
    theme: 'soft',
    icon: (
      <>
        <rect x="3" y="8" width="18" height="4" rx="1" />
        <path d="M12 8v13M19 12v7a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-7" />
        <path d="M7.5 8a2.5 2.5 0 0 1 0-5C11 3 12 8 12 8s1-5 4.5-5a2.5 2.5 0 0 1 0 5" />
      </>
    ),
  },
]

function Icon({ children }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {children}
    </svg>
  )
}

export default function StepsSection() {
  return (
    <section className="join" id="participa" aria-labelledby="join-title">
      <div className="join-head">
        <div>
          <div className="eyebrow join-eyebrow">Cómo participar</div>
          <h2 id="join-title">
            Recoge, reporta y gana
            <br />
            en 4 pasos
          </h2>
        </div>
        <p>
          Cualquier persona de Cartagena puede sumarse. Cada kilo que recoges
          queda verificado y vuelve a ti como beneficio.
        </p>
      </div>

      <ol className="join-grid">
        {steps.map((s) => (
          <li className={`join-card join-card--${s.theme}`} key={s.num}>
            <span className="join-ghost" aria-hidden="true">
              {s.num}
            </span>
            <div className="join-meta">
              <span className="join-num">{s.num}</span>
              <span className="join-tag">{s.tag}</span>
            </div>
            <span className="join-icon">
              <Icon>{s.icon}</Icon>
            </span>
            <h3>{s.title}</h3>
            <div className="join-foot">
              <p>{s.desc}</p>
              <a href={s.href} className="join-arrow" aria-label={`Ir a: ${s.title}`}>
                <Icon>
                  <path d="M7 17 17 7M8 7h9v9" />
                </Icon>
              </a>
            </div>
          </li>
        ))}
      </ol>
    </section>
  )
}
