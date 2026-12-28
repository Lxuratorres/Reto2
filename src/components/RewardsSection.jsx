import './RewardsSection.css'

const rewards = [
  {
    img: '/premio-bici.webp',
    alt: 'Bicicleta amarilla apoyada en una casa de ladrillo',
    tag: 'Para moverte',
    title: 'Una nueva ruta',
    desc: 'Una bicicleta para recorrer tu ciudad de una manera más sostenible.',
  },
  {
    img: '/premio-mercado.webp',
    alt: 'Canasta de mimbre con tomates, zanahoria y hierbas frescas',
    tag: 'Para compartir',
    title: 'Un mercado para casa',
    desc: 'Productos frescos para disfrutar en familia y apoyar lo local.',
  },
  {
    img: '/premio-huerto.webp',
    alt: 'Jardinera de madera llena de plantas en un patio',
    tag: 'Para cultivar',
    title: 'Un huerto en casa',
    desc: 'Un pequeño espacio verde que crece contigo, todos los días.',
  },
]

export default function RewardsSection() {
  return (
    <section className="rewards" id="premios" aria-labelledby="rewards-title">
      <div className="rewards-head">
        <div>
          <div className="eyebrow dark">Reciclar trae cosas buenas</div>
          <h2 id="rewards-title">
            Lo bueno vuelve
            <br />
            <em>cuando reciclas.</em>
          </h2>
        </div>
        <p className="rewards-intro">
          Cada botella que recuperamos abre la puerta a nuevas oportunidades
          para ti y para tu comunidad.
        </p>
      </div>

      <div className="reward-list">
        {rewards.map((r) => (
          <article className="reward" key={r.title}>
            <div className="reward-bubble">
              <img src={r.img} alt={r.alt} />
              <span className="reward-tag">{r.tag}</span>
            </div>
            <h3>{r.title}</h3>
            <p>{r.desc}</p>
          </article>
        ))}
      </div>

      <div className="reward-footer">
        <p>
          Estos premios son ejemplos visuales; las condiciones y disponibilidad
          se definirán más adelante.
        </p>
        <a href="#mapa">
          Explora el mapa de zonas
          <span aria-hidden="true"> ↗</span>
        </a>
      </div>
    </section>
  )
}
