import { useEffect, useState } from 'react'
import './Hero.css'

// Fotos de la portada, en orden
const slides = [
  { src: '/portada/1.webp', alt: 'Recicladores recogen plástico en una playa de Cartagena' },
  { src: '/portada/2.webp', alt: 'Playa y edificios de Cartagena al atardecer' },
  { src: '/portada/3.webp', alt: 'Castillo de San Felipe de Barajas' },
  { src: '/portada/4.webp', alt: 'Torre del Reloj al atardecer' },
  { src: '/portada/5.webp', alt: 'Atardecer frente a los edificios de la bahía' },
]
const INTERVAL = 6000

const two = (n) => String(n).padStart(2, '0')

export default function Hero() {
  const [current, setCurrent] = useState(0)
  const [paused, setPaused] = useState(false)
  const next = (current + 1) % slides.length

  // Cambia sola cada 6 s; se detiene con el cursor o el foco en la tarjeta
  useEffect(() => {
    if (paused || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const t = setTimeout(() => setCurrent(next), INTERVAL)
    return () => clearTimeout(t)
  }, [next, paused])

  return (
    <section
      id="inicio"
      className="hero"
      aria-label="Heroica Verde, reciclaje en Cartagena"
    >
      <div className="hero-slides" aria-hidden="true">
        {slides.map((s, i) => (
          <img key={s.src} src={s.src} alt="" className={i === current ? 'is-active' : ''} />
        ))}
      </div>

      <div className="hero-word" aria-hidden="true">
        HEROICA
      </div>

      {/* Solo la primera foto tiene recicladores por delante del título */}
      <div
        className={`hero-people ${current === 0 ? 'is-active' : ''}`}
        aria-hidden="true"
      />

      <h1 className="visually-hidden">
        Heroica Verde: reciclaje y economía circular en Cartagena
      </h1>

      <div className="hero-bottom">
        <div className="hero-left">
          <div className="stats">
            <div className="stat">
              <strong>20K+</strong>
              <span>Kg de plástico recuperados</span>
            </div>
            <div className="stat">
              <strong>2K+</strong>
              <span>Recicladores activos</span>
            </div>
            <div className="stat">
              <strong>500+</strong>
              <span>Zonas mapeadas</span>
            </div>
          </div>

          <div className="hero-action">
            <div className="button-group">
              <a className="button" href="#mapa">
                Recicla ahora
              </a>
              <a
                className="circle"
                href="#mapa"
                aria-label="Explorar el mapa de reciclaje"
              >
                ↗
              </a>
            </div>
            <p>
              Conectamos recicladores, comunidades y empresas para que cada kilo
              de plástico cuente y vuelva como beneficio a tu barrio.
            </p>
          </div>
        </div>

        {/* Miniatura de la foto que sigue; al pulsarla se pasa a ella */}
        <button
          type="button"
          className="slide-card"
          aria-label={`Foto ${current + 1} de ${slides.length}. Ver la siguiente: ${slides[next].alt}`}
          onClick={() => setCurrent(next)}
          onMouseEnter={() => setPaused(true)}
          onMouseLeave={() => setPaused(false)}
          onFocus={(e) => setPaused(e.target.matches(':focus-visible'))}
          onBlur={() => setPaused(false)}
        >
          <img key={next} src={slides[next].src} alt="" />
          <span className="slide-progress">
            <span>
              {two(current + 1)}/{two(slides.length)}
            </span>
            <i style={{ '--progress': `${((current + 1) / slides.length) * 100}%` }} />
          </span>
        </button>
      </div>
    </section>
  )
}
