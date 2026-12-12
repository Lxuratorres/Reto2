import './Hero.css'

export default function Hero() {
  return (
    <section
      id="inicio"
      className="hero"
      aria-label="Heroica Verde, reciclaje en Cartagena"
    >
      <div className="hero-word" aria-hidden="true">
        HEROICA
      </div>

      <div className="hero-people" aria-hidden="true" />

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

        <div className="slide-card" aria-label="Vista de recicladores en la playa">
          <img
            src="/playa.png"
            alt="Recicladores recogen plástico en una playa de Cartagena"
          />
          <div className="slide-progress">
            <span>01/05</span>
            <i />
          </div>
        </div>
      </div>
    </section>
  )
}
