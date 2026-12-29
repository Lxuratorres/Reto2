import { useEffect, useRef, useState } from 'react'
import { actores } from '../data/plasticos'
import { pantallaQuieta, quieto, redMinima } from '../utils/equipo'
import Foto3D from './Foto3D'
import './ActorsSection.css'

// En un equipo que no pudo con la escena, las visitas siguientes abren de una vez con la foto
let pesado = false

export default function ActorsSection() {
  const [i, setI] = useState(0)
  const [lista, setLista] = useState(false)
  const lienzo = useRef(null)
  const marco = useRef(null)
  const escena = useRef(null)
  const elegido = useRef(0)
  const a = actores[i]

  useEffect(() => {
    if (pesado || redMinima()) return
    let fuera = false
    import('./escenas/cadena')
      .then(async ({ crearCadena }) => {
        if (!fuera && lienzo.current) await pantallaQuieta(lienzo.current)
        if (fuera || !lienzo.current) return
        const nueva = await crearCadena({
          canvas: lienzo.current,
          marco: marco.current,
          actor: 0,
          quieto,
          onElegir: setI,
          onLento() {
            pesado = true
            setLista(false)
            escena.current?.cerrar()
            escena.current = null
          },
        })
        if (fuera) return nueva.cerrar()
        escena.current = nueva
        nueva.actor(elegido.current)
        const ok = await escena.current.listo
        if (!fuera && ok) setLista(true)
      })
      .catch((err) => console.warn('No se pudo mostrar la escena de actores:', err))
    return () => {
      fuera = true
      escena.current?.cerrar()
      escena.current = null
    }
  }, [])

  const ir = (k) => {
    elegido.current = k
    escena.current?.actor(k)
    setI(k)
  }

  return (
    <section className={`act ${lista ? 'act--lista' : ''}`} id="actores" aria-labelledby="act-title">
      <div className="act-cielo">
        <canvas ref={lienzo} aria-hidden="true" />
      </div>
      <div className="act-marco" ref={marco}>
        <Foto3D src={`/portada3d/actor-${i}.webp`} medio={[2.72, 1.5]} ancho={3.4} oculta={lista} />
      </div>

      <div className="act-intro">
        <h2 id="act-title">Quién mueve la cadena</h2>
        <p>Cuatro actores mueven la cadena, y cada uno gana algo al hacerlo. Si uno falla, el material vuelve a la calle.</p>
      </div>

      <div className="act-ficha" aria-live="polite">
        <div key={a.id} className="act-cambia">
          <h3>{a.nombre}</h3>
          <p>{a.hace}</p>
          <h4>{a.clave}</h4>
          <p>{a.detalle}</p>
          {a.enlace && (
            <a className="act-boton" href={a.enlace.href}>
              {a.enlace.texto}
            </a>
          )}
        </div>
      </div>

      <ol className="act-pasos">
        {actores.map((x, k) => (
          <li key={x.id}>
            <button type="button" aria-pressed={k === i} onClick={() => ir(k)}>
              <b>{k + 1}</b>
              <span>
                <strong>{x.verbo}</strong>
                {x.nombre}
              </span>
            </button>
          </li>
        ))}
      </ol>
    </section>
  )
}
