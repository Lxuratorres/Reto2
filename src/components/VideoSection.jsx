import './VideoSection.css'

export default function VideoSection() {
  return (
    <section className="video" id="como-funciona">
      <div className="video-content">
        <div className="eyebrow">Del mar a la industria</div>
        <h2>
          Una Heroica más limpia empieza con cada botella que recoges.
        </h2>
        <p>
          Heroica Verde acompaña a recicladores y comunidades en la recolección
          diaria, y conecta cada kilo verificado con las empresas y la Alcaldía
          para que el beneficio vuelva al barrio.
        </p>
        <a className="video-button" href="#mapa">
          Ver cómo funciona
          <span aria-hidden="true">↓</span>
        </a>
      </div>
      <div className="video-label">Video de demostración · Heroica Verde</div>
    </section>
  )
}
