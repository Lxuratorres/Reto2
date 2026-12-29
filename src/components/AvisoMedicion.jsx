import { useState } from 'react'
import { faltaPreguntar, responder } from '../utils/medicion'
import './AvisoMedicion.css'

// Pide permiso antes de medir. No aparece si Analytics no está configurado
export default function AvisoMedicion() {
  const [abierto, setAbierto] = useState(faltaPreguntar)
  if (!abierto) return null
  const elegir = (si) => {
    responder(si)
    setAbierto(false)
  }
  return (
    <aside className="aviso-medicion" aria-label="Medición de visitas">
      <p>¿Nos dejas contar tu visita con Google Analytics? Nos ayuda a mejorar la página.</p>
      <div>
        <button type="button" onClick={() => elegir(false)}>
          No, gracias
        </button>
        <button type="button" onClick={() => elegir(true)}>
          Aceptar
        </button>
      </div>
    </aside>
  )
}
