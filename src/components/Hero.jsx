import { useEffect, useRef, useState } from 'react'
import { actores, viajes } from '../data/portada'
import { ACTORES, MEDIO, proyectar, VIAJE } from './portada/composicion'
import { abrirRemoto } from './portada/remoto'
import { adelantar } from '../utils/adelanto'
import { desocupado, ligero, modesto, pausa, quieto, redLenta, redMinima, version } from '../utils/equipo'
import { SIN_TARJETA } from '../utils/ritmo'
import './Hero.css'

// Duración de la entrada (Hero.css); el 3D toma el lugar de la foto cuando termina
const ENTRADA = 1300

// Por qué se queda la foto, o null si va el 3D
function motivoFoto() {
  if (quieto) return 'el sistema pide reducir el movimiento'
  if (redMinima()) return 'la conexión es muy lenta o ahorra datos'
  return null
}

// El estudio 3D se arma una vez y se guarda: al volver al inicio ya está listo
let estudio = null
let cancelar = null
let yaEntro = false
let contarEtapa = () => {}
let alPerder3D = () => {}
function abrirEstudio() {
  if (estudio) return estudio
  const corte = new AbortController()
  cancelar = corte
  const este = abrirRemoto({
    senal: corte.signal,
    ligero,
    modesto,
    version: version(),
    alCambiarEtapa: (viaje) => contarEtapa(viaje),
    alPerder(canvas) {
      canvas.closest('.hero')?.classList.remove('con-3d')
      canvas.remove()
      estudio = null
      alPerder3D()
    },
  })
  estudio = este
  const fin = () => cancelar === corte && (cancelar = null)
  este.then(fin, () => {
    fin()
    if (estudio === este) estudio = null
  })
  return este
}

// Zona sensible de cada actor: la plataforma y lo que hay encima
const zonas = ACTORES.map(([x, y, z]) => {
  const [izq, arriba] = proyectar([x - 1.02, y + 1.12, z])
  const [der, abajo] = proyectar([x + 1.02, y - 0.62, z])
  return { left: `${izq}%`, top: `${arriba}%`, width: `${der - izq}%`, height: `${abajo - arriba}%` }
})

// Casa, flechas y fábrica
const iconos = [
  'M3 9.5 10 3.5l7 6M5 8.5v8h10v-8M8.5 16.5v-4.5h3v4.5',
  'M7.2 7.4 10 3l2.8 4.4M14.6 9.6l2.7 4.9h-5M7.7 14.5H2.8l2.6-4.9',
  'M3 16.5v-8l4.5 3v-3l4.5 3v-7h4.5v12z',
]

export default function Hero() {
  const [i, setI] = useState(-1)
  const [entra] = useState(() => !yaEntro)
  const seccion = useRef(null)
  const lienzo = useRef(null)
  const marco = useRef(null)
  const elegido = useRef(-1)
  const [{ etapa, material }, setViaje] = useState({ etapa: -1, material: 0 })
  const viaje = viajes[material]
  const actor = actores[i]
  const enViaje = etapa >= 0 ? VIAJE[etapa][1] : -1

  useEffect(() => {
    let fuera = false
    let e = null
    let espera = 0
    const inicio = performance.now()
    const hero = seccion.current
    yaEntro = true
    contarEtapa = setViaje

    async function medir() {
      const s = hero.getBoundingClientRect()
      const m = marco.current.getBoundingClientRect()
      const [w, h] = [Math.round(s.width), Math.round(s.height)]
      // Nítido, pero sin pedir más píxeles de los que un equipo medio maneja bien
      const dpr = Math.min(window.devicePixelRatio || 1, 2, Math.sqrt((ligero ? 1.5e6 : 3e6) / (w * h)))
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
      const motivo = motivoFoto()
      if (motivo) {
        adelantar()
        return console.info(`Portada con foto fija: ${motivo}.`)
      }
      // El 3D trabaja en su propio hilo: con buena red arranca de una vez; si no, primero el texto y la foto
      if (!estudio && (modesto || redLenta())) await desocupado(400)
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
      e.viajar()
      adelantar()
      observa.observe(hero)
      observa.observe(marco.current)
      hero.addEventListener('pointermove', mirar, { passive: true })
    }
    // Si la descarga o la tarjeta gráfica fallan, se intenta otra vez antes de quedarse con la foto
    let intentos = 0
    let reintento = 0
    const empezar = () =>
      abrir().catch((err) => {
        if (fuera) return
        if (++intentos > 2 || err.message.includes(SIN_TARJETA)) {
          adelantar()
          return console.warn('La portada se queda con la foto fija:', err)
        }
        reintento = setTimeout(empezar, 1500 * intentos)
      })
    alPerder3D = () => {
      e = null
      observa.disconnect()
      setViaje({ etapa: -1, material: 0 })
      if (!fuera && ++intentos <= 2) reintento = setTimeout(empezar, 1500 * intentos)
    }
    empezar()
    return () => {
      fuera = true
      contarEtapa = () => {}
      alPerder3D = () => {}
      clearTimeout(espera)
      clearTimeout(reintento)
      observa.disconnect()
      hero.removeEventListener('pointermove', mirar)
      e?.pausar()
      // Un 3D a medio preparar le quitaría velocidad a la pantalla siguiente
      if (cancelar) {
        cancelar.abort()
        cancelar = estudio = null
      }
    }
  }, [entra])

  const elegir = (k) => {
    if (k === elegido.current) return
    elegido.current = k
    setI(k)
    estudio?.then((e) => e.elegir(k)).catch(() => {})
  }

  return (
    <section
      id="inicio"
      className={`hero ${entra ? 'hero--entra' : ''}`}
      aria-labelledby="hero-title"
      ref={seccion}
      // Tocar fuera de los actores suelta el elegido
      onPointerDown={(ev) => !ev.target.closest('.hero-actor, .hero-ficha') && elegir(-1)}
    >
      <div className="hero-hojas" aria-hidden="true">
        <img src="/portada3d/rama.webp" alt="" width="640" height="520" />
        <img src="/portada3d/rama.webp" alt="" width="640" height="520" />
        <img src="/portada3d/hoja.webp" alt="" width="460" height="330" />
      </div>
      <div className="hero-lienzo" ref={lienzo} aria-hidden="true" />

      <div className="hero-texto">
        <h1 id="hero-title">
          <span className="hero-ciudad">Cartagena circular:</span>{' '}
          <span className="hero-promesa">cumplimiento ambiental para hoteles y plástico verificado para la industria.</span>
        </h1>
        <p>Conectamos recicladores y centros de aprovechamiento con hoteles, industria y entidades públicas.</p>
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
              className={`hero-actor hero-actor--${x.id} ${k === i ? 'activo' : ''} ${i < 0 && k === enViaje ? 'en-viaje' : ''}`}
              style={zonas[k]}
              href={x.href}
              aria-describedby={k === i ? 'hero-ficha' : undefined}
              onPointerEnter={(ev) => ev.pointerType === 'mouse' && elegir(k)}
              onPointerLeave={(ev) => ev.pointerType === 'mouse' && elegir(-1)}
              // Con el dedo, el primer toque muestra la información y el segundo entra (FullPage respeta esta marca)
              onPointerDown={(ev) => ev.currentTarget.toggleAttribute('data-primer-toque', ev.pointerType !== 'mouse' && k !== elegido.current)}
              onFocus={(ev) => ev.target.matches(':focus-visible') && elegir(k)}
              onBlur={(ev) => !ev.relatedTarget?.closest?.('.hero-ficha') && elegir(-1)}
              onClick={(ev) => {
                if (!ev.currentTarget.hasAttribute('data-primer-toque')) return
                ev.preventDefault()
                ev.currentTarget.removeAttribute('data-primer-toque')
                elegir(k)
              }}
            >
              <span className="hero-chapa">
                <span>
                  <svg viewBox="0 0 20 20" aria-hidden="true">
                    <path d={iconos[k]} />
                  </svg>
                  {x.nombre}
                </span>
                <span aria-hidden={k !== i}>{x.etiqueta}</span>
              </span>
            </a>
          ))}
        </div>
      </div>

      <div className="hero-ficha" id="hero-ficha" aria-live="polite">
        {actor ? (
          <p key={actor.id}>
            {actor.texto} <a href={actor.href}>{actor.enlace}</a>
          </p>
        ) : (
          etapa < 0 && <p className="hero-pista">Toca un actor para conocer su papel en la cadena.</p>
        )}
      </div>
      {!actor && etapa >= 0 && (
        <div className="hero-viaje" aria-hidden="true">
          <div>
            {viaje.map((x, k) => (
              <i key={x.nombre} className={k <= etapa ? 'va' : ''} />
            ))}
          </div>
          <p key={`${material}-${etapa}`}>
            <strong>{viaje[etapa].nombre}</strong>
            {viaje[etapa].texto}
          </p>
        </div>
      )}

      <p className="hero-frase">
        <span>Una ciudad · Una cadena de valor · Un propósito compartido</span>
      </p>
    </section>
  )
}
