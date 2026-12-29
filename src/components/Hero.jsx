import { useEffect, useRef, useState } from 'react'
import { actores } from '../data/portada'
import { ACTORES, MEDIO, proyectar } from './portada/composicion'
import { abrirRemoto } from './portada/remoto'
import './Hero.css'

const quieto = window.matchMedia('(prefers-reduced-motion: reduce)')
const tactil = window.matchMedia('(hover: none)')

// Duración de la entrada (Hero.css); el 3D toma el lugar de la foto cuando termina
const ENTRADA = 2400

// Con ahorro de datos o conexión lenta basta la foto. Con «reducir movimiento», también
function conviene3D() {
  const red = navigator.connection
  return !quieto.matches && !red?.saveData && !/2g|3g/.test(red?.effectiveType ?? '')
}
const ligero = () => tactil.matches || (navigator.hardwareConcurrency ?? 8) <= 4 || (navigator.deviceMemory ?? 8) <= 4

// El estudio 3D se arma una vez y se guarda: al volver al inicio ya está listo
let estudio = null
let yaEntro = false
function abrirEstudio() {
  estudio ??= abrirRemoto({
    ligero: ligero(),
    alPerder(canvas) {
      canvas.closest('.hero')?.classList.remove('con-3d')
      canvas.remove()
      estudio = null
    },
  })
  estudio.catch(() => (estudio = null))
  return estudio
}

const pausa = (ms) => new Promise((r) => setTimeout(r, ms))
const desocupado = () => new Promise((r) => (window.requestIdleCallback ? requestIdleCallback(r, { timeout: 1500 }) : setTimeout(r, 300)))

// Zona sensible de cada actor: la plataforma y lo que hay encima
const zonas = ACTORES.map(([x, y, z]) => {
  const [izq, arriba] = proyectar([x - 1.02, y + 1.12, z])
  const [der, abajo] = proyectar([x + 1.02, y - 0.62, z])
  return { left: `${izq}%`, top: `${arriba}%`, width: `${der - izq}%`, height: `${abajo - arriba}%` }
})

export default function Hero() {
  const [i, setI] = useState(-1)
  const [entra] = useState(() => !yaEntro)
  const seccion = useRef(null)
  const lienzo = useRef(null)
  const marco = useRef(null)
  const elegido = useRef(-1)
  const actor = actores[i]

  useEffect(() => {
    let fuera = false
    let e = null
    let espera = 0
    const inicio = performance.now()
    const hero = seccion.current
    yaEntro = true

    async function medir() {
      const s = hero.getBoundingClientRect()
      const m = marco.current.getBoundingClientRect()
      const [w, h] = [Math.round(s.width), Math.round(s.height)]
      // Nítido, pero sin pedir más píxeles de los que un equipo medio maneja bien
      const dpr = Math.min(window.devicePixelRatio || 1, 2, Math.sqrt((ligero() ? 1.5e6 : 3e6) / (w * h)))
      await e.medir({ w, h, cx: m.left - s.left + m.width / 2, cy: m.top - s.top + m.height / 2, px: m.width / 2 / MEDIO[0], dpr })
    }
    const observa = new ResizeObserver(() => {
      if (!e) return
      clearTimeout(espera)
      espera = setTimeout(() => medir().catch(() => {}), 120)
    })
    const mirar = (ev) => {
      if (!e || ev.pointerType !== 'mouse') return
      e.mirar((ev.clientX / window.innerWidth) * 2 - 1, (ev.clientY / window.innerHeight) * 2 - 1)
    }

    async function abrir() {
      if (!conviene3D()) return
      // Primero el texto y la foto; el 3D se descarga cuando la página está desocupada
      if (!estudio) await desocupado()
      while (!fuera && hero.closest('.is-moving')) await pausa(60)
      if (fuera) return
      e = await abrirEstudio()
      if (entra) await pausa(ENTRADA - (performance.now() - inicio))
      if (fuera) return
      lienzo.current.append(e.canvas)
      e.elegir(elegido.current)
      await medir()
      if (fuera) return
      hero.classList.add('con-3d')
      e.seguir()
      observa.observe(hero)
      observa.observe(marco.current)
      hero.addEventListener('pointermove', mirar, { passive: true })
    }
    abrir().catch((err) => console.warn('La portada se queda con la foto fija:', err))
    return () => {
      fuera = true
      clearTimeout(espera)
      observa.disconnect()
      hero.removeEventListener('pointermove', mirar)
      e?.pausar()
    }
  }, [entra])

  const elegir = (k) => {
    if (k === elegido.current) return
    elegido.current = k
    setI(k)
    estudio?.then((e) => e.elegir(k)).catch(() => {})
  }

  return (
    <section id="inicio" className={`hero ${entra ? 'hero--entra' : ''}`} aria-labelledby="hero-title" ref={seccion}>
      <div className="hero-hojas" aria-hidden="true">
        <img src="/portada3d/rama.webp" alt="" width="640" height="520" />
        <img src="/portada3d/rama.webp" alt="" width="640" height="520" />
        <img src="/portada3d/hoja.webp" alt="" width="460" height="330" />
      </div>
      <div className="hero-lienzo" ref={lienzo} aria-hidden="true" />

      <div className="hero-texto">
        <h1 id="hero-title">
          <span className="hero-ciudad">Cartagena</span> <span>transforma.</span> <span>Todos hacemos</span> <span>parte.</span>
        </h1>
        <p>Conectamos personas, recicladores y empresas para convertir residuos en nuevas oportunidades.</p>
        <div className="hero-buttons">
          <a className="hero-button hero-button--start" href="#registro">
            Quiero reciclar
          </a>
          <a className="hero-button" href="#registro/reciclador">
            Soy reciclador
          </a>
          <a className="hero-button" href="#mamonal">
            Soy empresa
          </a>
        </div>
      </div>

      <div className="hero-marco">
        <div className="hero-escena" ref={marco} role="group" aria-label="La cadena del reciclaje: comunidad, recicladores y empresas">
          <img className="hero-foto" src="/portada3d/planeta.webp" alt="" width="1560" height="1240" />
          <img className="hero-foto hero-foto--actores" src="/portada3d/actores.webp" alt="" width="1560" height="1240" />
          {actores.map((x, k) => (
            <a
              key={x.id}
              className={`hero-actor hero-actor--${x.id} ${k === i ? 'activo' : ''}`}
              style={zonas[k]}
              // Con el dedo, el primer toque muestra la información y el segundo entra
              href={k === i || !tactil.matches ? x.href : undefined}
              role={k === i || !tactil.matches ? undefined : 'link'}
              tabIndex={0}
              onPointerEnter={(ev) => ev.pointerType === 'mouse' && elegir(k)}
              onPointerLeave={(ev) => ev.pointerType === 'mouse' && elegir(-1)}
              onFocus={(ev) => ev.target.matches(':focus-visible') && elegir(k)}
              onBlur={() => !tactil.matches && elegir(-1)}
              onClick={(ev) => {
                if (k !== i && tactil.matches) ev.preventDefault()
                elegir(k)
              }}
            >
              <span className="hero-chapa">
                <span>{x.nombre}</span>
                <span aria-hidden={k !== i}>{x.etiqueta}</span>
              </span>
            </a>
          ))}
        </div>
      </div>

      <div className="hero-ficha" aria-live="polite">
        {actor ? (
          <p key={actor.id}>
            {actor.texto} <a href={actor.href}>{actor.enlace}</a>
          </p>
        ) : (
          <p className="hero-pista">Toca un actor para conocer su papel en la cadena.</p>
        )}
      </div>

      <p className="hero-frase">
        <span>Una ciudad · Una cadena de valor · Un propósito compartido</span>
      </p>
    </section>
  )
}
