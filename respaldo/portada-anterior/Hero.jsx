import './Hero.css'

// Capas de atrás hacia delante: foto de la playa, título, la persona y la caja
// recortadas de la misma foto y, por último, texto y botones.
// La foto cubre la ventana: su ancho real depende también del alto
const ancho = 'max(100vw, 178vh)'

export default function Hero() {
  return (
    <section id="inicio" className="hero" aria-labelledby="hero-title">
      <div className="hero-photo" aria-hidden="true">
        <picture>
          {/* En celular se usa solo el trozo que se ve */}
          <source
            media="(max-aspect-ratio: 3/4)"
            srcSet="/hero-fondo-movil-1120.webp 1120w, /hero-fondo-movil.webp 1560w"
            sizes="max(100vw, 76vh)"
          />
          <img
            src="/hero-fondo-1920.webp"
            srcSet="/hero-fondo-1920.webp 1920w, /hero-fondo.webp 2688w"
            sizes={ancho}
            width="1920"
            height="1080"
            fetchPriority="high"
            alt=""
          />
        </picture>
      </div>
      <h1 id="hero-title">
        <span className="hero-less">Menos</span> <span className="hero-word">plástico</span>{' '}
        <span className="hero-world">en&nbsp;el mundo.</span>
      </h1>
      <picture>
        {/* En vertical no se muestra: así tampoco se descarga */}
        <source media="(max-aspect-ratio: 1/1)" srcSet="data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==" />
        <img
          className="hero-people"
          src="/hero-gente-1920.webp"
          srcSet="/hero-gente-1920.webp 1920w, /hero-gente.webp 2688w"
          sizes={ancho}
          alt=""
        />
      </picture>
      <p className="hero-notice">Reciclaje y economía circular en Cartagena de Indias</p>

      <div className="hero-content">
        <p>
          Heroica Verde une a recicladores, comunidades y empresas. Cada botella
          que recoges deja de contaminar, vuelve a la industria y se convierte en
          algo nuevo.
        </p>
        <div className="hero-buttons">
          <a className="hero-button hero-button--start" href="#registro">
            Comenzar
          </a>
          <a className="hero-button" href="#como-funciona">
            Conocer más
          </a>
        </div>
      </div>
    </section>
  )
}
