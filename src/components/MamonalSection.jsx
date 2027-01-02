import Pelicula from './Pelicula'
import './MamonalSection.css'

// Lo que ya permite el panel de empresas de la plataforma
const valores = [
  ['Material recuperado', 'Lotes clasificados por tipo y calidad, con código QR y su historial.'],
  ['Centros de acopio', 'Compra a quienes pesan y clasifican el material en la ciudad.'],
  ['Retos ambientales', 'Metas de recolección con grupos de la ciudad y premios de tu marca.'],
  ['Residuos aprovechados', 'Menos material en rellenos y más materia prima local.'],
  ['Colaboración', 'Beneficios para los recicladores, creados y entregados por tu empresa.'],
]

export default function MamonalSection() {
  return (
    <section id="mamonal" className="mamonal" aria-labelledby="mamonal-title">
      <div className="mamonal-heading">
        <h2 id="mamonal-title">Tu próxima materia prima ya está en Cartagena.</h2>
        <p>
          Conectamos lo que se recupera en calles, playas y caños con las empresas que pueden volver a fabricar con ello,
          de los barrios a la zona industrial de Mamonal.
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
            Entrar como empresa
          </a>
          <p>Las cuentas de empresas aliadas las habilita el equipo de Heroica Verde.</p>
        </div>
      </div>

      <Pelicula
        carpeta="mamonal"
        descripcion="Recorrido del plástico: se recoge en las calles de Cartagena, se clasifica y se compacta, viaja en camión hasta Mamonal y se tritura, se lava y se convierte en pellets"
      />

      <p className="mamonal-note">
        Recreación ilustrativa. Las instalaciones se inspiran en la zona
        industrial de Mamonal y no representan convenios con empresas.
      </p>
    </section>
  )
}
