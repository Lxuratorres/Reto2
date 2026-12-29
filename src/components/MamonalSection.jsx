import { useEffect, useRef } from 'react'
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
  const video = useRef(null)

  useEffect(() => {
    const el = video.current
    // Sin sonido: es la condición de los navegadores para que arranque solo
    el.muted = true
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const play = () => el.play().catch(() => {})
    play()
    // Algunos navegadores lo detienen al cambiar de pestaña
    document.addEventListener('visibilitychange', play)
    return () => document.removeEventListener('visibilitychange', play)
  }, [])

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

      <video
        ref={video}
        className="mamonal-film"
        poster="/mamonal/portada.webp"
        width="1920"
        height="1080"
        muted
        loop
        playsInline
        preload="auto"
        disablePictureInPicture
        disableRemotePlayback
        tabIndex={-1}
        aria-label="Recorrido del plástico: se recoge en las calles de Cartagena, se clasifica y se compacta, viaja en camión hasta Mamonal y se tritura, se lava y se convierte en pellets"
      >
        <source src="/mamonal/recorrido-movil.mp4" type="video/mp4" media="(max-width: 900px)" />
        <source src="/mamonal/recorrido.mp4" type="video/mp4" />
      </video>

      <p className="mamonal-note">
        Recreación ilustrativa. Las instalaciones se inspiran en la zona
        industrial de Mamonal y no representan convenios con empresas.
      </p>
    </section>
  )
}
