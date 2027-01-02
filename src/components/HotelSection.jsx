import Pelicula from './Pelicula'
import './MamonalSection.css'

// Provisional: solo lo que ya permite la plataforma. Aquí entra el contenido de Anqui SGI Consulting cuando lo envíe.
const valores = [
  ['Recogida sin camión', 'Publicas el plástico que tienes listo y un reciclador va por él.'],
  ['Kilos verificados', 'Cada entrega se pesa en un centro de acopio y queda registrada.'],
  ['Material Grado A', 'La mejor clasificación es solo para el plástico limpio de hoteles y comercios.'],
  ['Retos colectivos', 'Pones una meta de reciclaje para grupos de la ciudad y el premio al cumplirla.'],
  ['Beneficios de tu hotel', 'Creas premios para quienes reciclan y ves cuántos se han entregado.'],
]

export default function HotelSection() {
  return (
    <section id="hotel" className="mamonal" aria-labelledby="hotel-title">
      <div className="mamonal-heading">
        <h2 id="hotel-title">El plástico de tu hotel puede tener otra vida.</h2>
        <p>
          Tu equipo lo separa limpio, un reciclador lo recoge y un centro de acopio lo pesa. Tú sigues cada entrega desde
          tu panel.
        </p>
        <ul className="mamonal-valores">
          {valores.map(([nombre, texto]) => (
            <li key={nombre}>
              <strong>{nombre}</strong>
              {texto}
            </li>
          ))}
        </ul>
        <div className="mamonal-entrar">
          <a className="land-boton" href="#login">
            Entrar como hotel
          </a>
          <p>Las cuentas de hoteles aliados las habilita el equipo de Heroica Verde.</p>
        </div>
      </div>

      <Pelicula
        carpeta="hotel"
        descripcion="Recorrido del plástico de un hotel: el personal separa las botellas, las deja listas en sacos, un reciclador las recoge y un centro de acopio las pesa"
      />

      <p className="mamonal-note">
        Recreación ilustrativa. El hotel y las personas son ficticios y no representan convenios con empresas.
      </p>
    </section>
  )
}
