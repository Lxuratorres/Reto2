import { useEffect, useRef } from 'react'
import { redMinima } from '../utils/equipo'

// Video sin sonido de los apartados «Soy Hotel» y «Soy empresa» (estilos en MamonalSection.css).
// Solo se descarga al llegar a su pantalla; con ahorro de datos o red 2G queda la foto.
export default function Pelicula({ carpeta, descripcion }) {
  const video = useRef(null)

  useEffect(() => {
    const el = video.current
    // Sin sonido: es la condición de los navegadores para que arranque solo
    el.muted = true
    if (redMinima() || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const play = () => el.play().catch(() => {})
    play()
    // Algunos navegadores lo detienen al cambiar de pestaña
    document.addEventListener('visibilitychange', play)
    return () => document.removeEventListener('visibilitychange', play)
  }, [])

  return (
    <video
      ref={video}
      className="mamonal-film"
      poster={`/${carpeta}/portada.webp`}
      width="1920"
      height="1080"
      muted
      loop
      playsInline
      preload="none"
      disablePictureInPicture
      disableRemotePlayback
      tabIndex={-1}
      aria-label={descripcion}
    >
      <source src={`/${carpeta}/recorrido-movil.mp4`} type="video/mp4" media="(max-width: 900px)" />
      <source src={`/${carpeta}/recorrido.mp4`} type="video/mp4" />
    </video>
  )
}
