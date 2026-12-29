import { useEffect, useRef, useState } from 'react'
import { objetos } from '../data/portada'
import { abrirRemoto } from './portada/remoto'
import './Hero.css'

const quieto = window.matchMedia('(prefers-reduced-motion: reduce)')
const vertical = window.matchMedia('(max-aspect-ratio: 1/1)')
// En celular el 3D (1,8 MB) se descarga solo si la persona toca un objeto
const celular = window.matchMedia('(hover: none) and (max-width: 900px), (hover: none) and (max-height: 500px)')
const medios = { ancha: [4.3, 2.05], alta: [2.9, 2.6] }

// El estudio 3D se arma una vez y se guarda: al volver al inicio ya está listo
let estudio = null
function abrirEstudio() {
  estudio ??= abrirRemoto((canvas) => {
    canvas.parentElement?.classList.remove('lista')
    estudio = null
  })
  estudio.catch(() => (estudio = null))
  return estudio
}

const pausa = (ms) => new Promise((r) => setTimeout(r, ms))

export default function Hero() {
  const [i, setI] = useState(-1)
  const seccion = useRef(null)
  const lienzo = useRef(null)
  const marco = useRef(null)
  const ficha = useRef(null)
  const elegido = useRef(-1)
  const o = objetos[i]

  useEffect(() => {
    let fuera = false
    let e = null
    let espera = 0
    let ultima = ''

    async function medir() {
      const s = seccion.current.getBoundingClientRect()
      const m = marco.current.getBoundingClientRect()
      const arreglo = vertical.matches ? 'alta' : 'ancha'
      const [mx, my] = medios[arreglo]
      const [w, h] = [Math.round(s.width), Math.round(s.height)]
      const px = Math.min(m.width / 2 / mx, m.height / 2 / my)
      // Nítido, pero sin pedir más píxeles de los que un equipo medio maneja bien
      const dpr = Math.min(window.devicePixelRatio || 1, 2, Math.sqrt((w < 900 ? 1.5e6 : 2.6e6) / (w * h)))
      const medida = { w, h, cx: m.left - s.left + m.width / 2, cy: m.top - s.top + m.height / 2, px, dpr, arreglo, muestras: w < 900 ? 36 : 48 }
      const firma = JSON.stringify(medida)
      if (firma === ultima || firma === e.firma) return lienzo.current.classList.add('lista')
      ultima = firma
      lienzo.current.classList.remove('lista')
      await e.medir(medida)
      if (fuera || ultima !== firma) return
      e.firma = firma
      lienzo.current.classList.add('lista')
    }

    const observa = new ResizeObserver(() => {
      if (!e) return
      clearTimeout(espera)
      espera = setTimeout(medir, 160)
    })

    async function abrir() {
      // Primero se ven el texto y la foto; el 3D entra cuando la página está tranquila
      if (!estudio && celular.matches) await new Promise((r) => marco.current.addEventListener('pointerdown', r, { once: true }))
      else if (!estudio) await pausa(350)
      while (!fuera && seccion.current?.closest('.is-moving')) await pausa(60)
      if (fuera) return
      e = await abrirEstudio()
      if (fuera) return
      lienzo.current.append(e.canvas)
      e.elegir(elegido.current, true)
      e.seguir()
      observa.observe(seccion.current)
      observa.observe(marco.current)
      await medir()
    }
    abrir().catch((err) => console.warn('La portada se queda con la foto fija:', err))
    return () => {
      fuera = true
      clearTimeout(espera)
      observa.disconnect()
      e?.pausar()
    }
  }, [])

  const elegir = (k) => {
    elegido.current = k
    setI(k)
    estudio?.then((e) => e.elegir(k, quieto.matches)).catch(() => {})
  }

  return (
    <section id="inicio" className="hero" aria-labelledby="hero-title" ref={seccion}>
      <div className="hero-lienzo" ref={lienzo} aria-hidden="true" />
      <p className="hero-notice">Reciclaje y economía circular en Cartagena de Indias</p>

      <div className="hero-texto">
        <h1 id="hero-title">Cada residuo tiene una nueva oportunidad.</h1>
        <p>
          Descubre cómo los residuos plásticos pueden convertirse en nuevos recursos. Explora sus materiales, conoce su
          impacto ambiental y descubre el potencial de la economía circular.
        </p>
        <div className="hero-buttons">
          <a className="hero-button hero-button--start" href="#plasticos">
            Comenzar
          </a>
          <a className="hero-button" href="#como-funciona">
            Conocer más
          </a>
        </div>
      </div>

      <div className="hero-marco" ref={marco}>
        <div className={`hero-escena ${o ? 'hay' : ''}`} role="group" aria-label="Objetos reciclables">
          <picture>
            <source media="(max-aspect-ratio: 1/1)" srcSet="/portada3d/alta.webp" width="1253" height="1123" />
            <img src="/portada3d/ancha.webp" alt="" width="1651" height="787" fetchPriority="high" />
          </picture>
          {objetos.map((x, k) => (
            <button
              key={x.id}
              type="button"
              className={`hero-objeto hero-objeto--${x.id}`}
              aria-pressed={k === i}
              onPointerEnter={(ev) => ev.pointerType === 'mouse' && elegir(k)}
              onFocus={(ev) => ev.target.matches(':focus-visible') && elegir(k)}
              onClick={() => {
                elegir(k)
                // En pantallas pequeñas la información queda más abajo: se acerca sola
                if (ficha.current.getBoundingClientRect().bottom > window.innerHeight + 4)
                  ficha.current.scrollIntoView({ block: 'end', behavior: quieto.matches ? 'auto' : 'smooth' })
              }}
            >
              <span>{x.corto}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="hero-ficha" aria-live="polite" ref={ficha}>
        {o ? (
          <div className="hero-dato" key={o.id}>
            <h2>{o.nombre}</h2>
            <dl>
              <div>
                <dt>Material</dt>
                <dd>{o.material}</dd>
              </div>
              <div>
                <dt>Función</dt>
                <dd>{o.funcion}</dd>
              </div>
              <div>
                <dt>Impacto ambiental</dt>
                <dd>{o.impacto}</dd>
              </div>
            </dl>
          </div>
        ) : (
          <p className="hero-pista">
            <span className="con-cursor">Pasa el cursor sobre un objeto</span>
            <span className="con-dedo">Toca un objeto</span> para saber de qué está hecho y qué pasa cuando se desecha mal.
          </p>
        )}
      </div>
    </section>
  )
}
