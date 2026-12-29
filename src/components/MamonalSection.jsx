import { useEffect, useRef } from 'react'
import './MamonalSection.css'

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
        <h2 id="mamonal-title">
          Del residuo al recurso: Cartagena conecta con Mamonal.
        </h2>
        <div className="mamonal-intro">
          <p>
            En Cartagena, los residuos plásticos representan una oportunidad para
            construir una industria más sostenible. Buscamos conectar la
            recolección, clasificación y transporte de materiales recuperados con
            empresas transformadoras que pueden incorporarlos en sus procesos
            productivos.
          </p>
          <p>
            Desde las calles de Cartagena hasta la zona industrial de Mamonal,
            cada material aprovechable puede tener una nueva oportunidad.
          </p>
          <p className="mamonal-motto">El plástico no termina. Se transforma.</p>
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
