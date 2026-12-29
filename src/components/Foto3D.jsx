import './Foto3D.css'

// Foto de una escena 3D, en el mismo lugar y tamaño que ocupará la escena.
// «medio» es el encuadre de la cámara y «ancho» lo que abarca la foto, los dos en unidades de la escena.
export default function Foto3D({ src, medio, ancho, oculta }) {
  return (
    <div className={`foto3d ${oculta ? 'foto3d--oculta' : ''}`} style={{ '--mx': medio[0], '--my': medio[1], '--ix': ancho }} aria-hidden="true">
      <img key={src} src={src} alt="" />
    </div>
  )
}
