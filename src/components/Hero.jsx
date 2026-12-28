import './Hero.css'

// Capas de atrás hacia delante: foto de la playa, título, la persona y la caja
// recortadas de la misma foto y, por último, texto y botones.
export default function Hero() {
  return (
    <section id="inicio" className="hero" aria-labelledby="hero-title">
      <div className="hero-photo" aria-hidden="true">
        <img src="/hero-fondo.webp" alt="" />
      </div>
      <h1 id="hero-title">
        <span className="hero-less">Menos</span> <span className="hero-word">plástico</span>{' '}
        <span className="hero-world">en&nbsp;el mundo.</span>
      </h1>
      <img className="hero-people" src="/hero-gente.webp" alt="" />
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
