import './VideoSection.css'

const pasos = [
  { nombre: 'Separar', texto: 'En casa y en el barrio se aparta lo que todavía sirve.' },
  { nombre: 'Recuperar', texto: 'El reciclador lo lleva al centro de acopio, que lo pesa y lo registra.' },
  { nombre: 'Transformar', texto: 'La empresa compra el material clasificado y lo vuelve materia prima.' },
  { nombre: 'Reutilizar', texto: 'Regresa a la ciudad como un producto nuevo, y el ciclo empieza otra vez.' },
]

export default function VideoSection() {
  return (
    <section className="ciclo" id="como-funciona" aria-labelledby="ciclo-title">
      <div className="ciclo-foto" aria-hidden="true" />
      <div className="ciclo-intro">
        <h2 id="ciclo-title">Del residuo al recurso</h2>
        <p>
          Heroica Verde conecta cada kilo verificado con quien lo recoge, quien lo clasifica y quien lo transforma, para que
          el beneficio vuelva al barrio.
        </p>
        <a className="land-boton" href="#plasticos">
          Conoce los materiales
        </a>
      </div>

      <ol className="ciclo-pasos">
        {pasos.map((p, i) => (
          <li key={p.nombre}>
            <img src={`/portada3d/paso-${i + 1}.webp`} alt="" width="620" height="620" loading="lazy" />
            <h3>
              <span>{`0${i + 1}`}</span>
              {p.nombre}
            </h3>
            <p>{p.texto}</p>
          </li>
        ))}
      </ol>
    </section>
  )
}
