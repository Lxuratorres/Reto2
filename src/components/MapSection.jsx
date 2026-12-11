import './MapSection.css'

export default function MapSection() {
  return (
    <section className="map-section" id="mapa" aria-labelledby="map-title">
      <div className="map-intro">
        <div className="eyebrow dark">Mapa de zonas</div>
        <h2 id="map-title">¿Dónde está el plástico?</h2>
        <p>
          Cada punto es una foto. Cada foto, un kilo que vuelve a la industria.
        </p>

        <ol className="steps">
          <li>
            <span className="num">1</span>
            <div>
              <strong>Foto en el punto</strong>
              <small>El reciclador la toma y el GPS guarda la ubicación.</small>
            </div>
          </li>
          <li>
            <span className="num">2</span>
            <div>
              <strong>Verificación</strong>
              <small>El equipo confirma que la foto es real.</small>
            </div>
          </li>
          <li>
            <span className="num">3</span>
            <div>
              <strong>Mapa al día</strong>
              <small>El punto se publica y el kilo queda trazado.</small>
            </div>
          </li>
        </ol>

        <div className="map-total">
          <strong>392</strong>
          <span>
            puntos mapeados
            <br />
            por la comunidad
          </span>
        </div>

        <div className="pills">
          <span className="pill">GPS al registrar</span>
          <span className="pill">Verificado antes de publicar</span>
        </div>
      </div>

      <div className="map-picture">
        <div className="map-crop">
          <img
            src="/mapa-base.png"
            alt="Mapa ilustrativo de Cartagena con puntos de residuos por categoría y zonas de la ciudad"
          />
        </div>
      </div>
    </section>
  )
}
