import './RewardsSection.css'

const rewards = [
  {
    img: '/premio-bici.webp',
    alt: 'Bicicleta amarilla apoyada en una casa de ladrillo',
    title: 'Una nueva ruta',
    desc: 'Una bicicleta para recorrer la ciudad.',
  },
  {
    img: '/premio-mercado.webp',
    alt: 'Canasta de mimbre con tomates, zanahoria y hierbas frescas',
    title: 'Un mercado para casa',
    desc: 'Productos frescos y locales.',
  },
  {
    img: '/premio-huerto.webp',
    alt: 'Jardinera de madera llena de plantas en un patio',
    title: 'Un huerto en casa',
    desc: 'Una jardinera para sembrar.',
  },
]

const recicladores = [
  ['Pago por cada kilo', 'según el material y su calidad'],
  ['Bono en zonas críticas', 'por recoger donde más se necesita'],
  ['Mercados, ropa y conectividad', 'de las empresas y centros aliados'],
  ['Historial verificable', 'de todo lo que ha entregado'],
]

const empresas = [
  ['Suministro local', 'material clasificado y con origen conocido'],
  ['Impacto que se puede probar', 'kilos y huella con certificado por lote'],
  ['Presencia en la ciudad', 'con retos y beneficios de su marca'],
]

const Lista = ({ datos }) => (
  <ul>
    {datos.map(([gana, detalle]) => (
      <li key={gana}>
        <strong>{gana}</strong>
        {detalle}
      </li>
    ))}
  </ul>
)

export default function RewardsSection() {
  return (
    <section className="rewards" id="premios" aria-labelledby="rewards-title">
      <h2 id="rewards-title">¿Qué ganas al participar?</h2>

      <div className="rewards-grupos">
        <article className="gana gana--comunidad">
          <h3>La comunidad</h3>
          <p>Reporta un punto con residuos. Cada reporte verificado te acerca a un beneficio, y tu barrio queda más limpio.</p>
          <div className="reward-list">
            {rewards.map((r) => (
              <figure className="reward" key={r.title}>
                <img src={r.img} alt={r.alt} loading="lazy" />
                <figcaption>
                  <strong>{r.title}</strong>
                  {r.desc}
                </figcaption>
              </figure>
            ))}
          </div>
          <div className="gana-pie">
            <a className="land-boton" href="#registro">
              Quiero reciclar
            </a>
            <small>Premios de ejemplo: las condiciones y la disponibilidad se definirán más adelante.</small>
          </div>
        </article>

        <article className="gana">
          <h3>Los recicladores</h3>
          <Lista datos={recicladores} />
          <a className="land-boton land-boton--linea" href="#registro/reciclador">
            Soy reciclador
          </a>
        </article>

        <article className="gana gana--empresas">
          <h3>Las empresas aliadas</h3>
          <Lista datos={empresas} />
          <a className="land-boton land-boton--claro" href="#mamonal">
            Ver las oportunidades
          </a>
        </article>
      </div>
    </section>
  )
}
