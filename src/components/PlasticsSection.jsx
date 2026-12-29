import { Component, lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react'
import { fuenteVida, futuro, plasticos, reciclaje } from '../data/plasticos'
import { pantallaQuieta, puede3D, quieto, redMinima } from '../utils/equipo'
import Foto3D from './Foto3D'
import './PlasticsSection.css'

const Escena = lazy(() => import('./plasticos/Escena'))
const total = plasticos.length
// En un equipo que no pudo con la escena, las visitas siguientes abren de una vez con la foto
let pesado = false

// Si la escena 3D falla, la información sigue en pie
class Resguardo extends Component {
  state = { roto: false }
  static getDerivedStateFromError() {
    return { roto: true }
  }
  componentDidCatch() {
    this.props.onFallo()
  }
  render() {
    return this.state.roto ? null : this.props.children
  }
}

export default function PlasticsSection() {
  const [i, setI] = useState(0)
  const [mal, setMal] = useState(true)
  const [dir, setDir] = useState(1)
  const [abierta, setAbierta] = useState(false)
  const [lista, setLista] = useState(false)
  const [soloFoto, setSoloFoto] = useState(() => pesado || redMinima())
  const alListo = useCallback(() => setLista(true), [])
  const alRendirse = useCallback(() => {
    pesado = true
    setSoloFoto(true)
    setLista(false)
  }, [])
  const cielo = useRef(null)
  const marco = useRef(null)
  const p = plasticos[i]
  const dato = mal ? futuro.sin : futuro.con

  // La escena entra cuando la pantalla termina de moverse
  useEffect(() => {
    if (soloFoto) return
    let fuera = false
    async function abrir() {
      if (cielo.current) await pantallaQuieta(cielo.current)
      if (fuera) return
      if (!puede3D()) throw new Error('sin WebGL')
      await Promise.all([import('./plasticos/Escena'), document.fonts.load('700 100px Montserrat').catch(() => {})])
      if (!fuera) setAbierta(true)
    }
    abrir().catch((err) => {
      console.warn('No se pudo mostrar la escena de plásticos:', err)
      if (!fuera) setSoloFoto(true)
    })
    return () => {
      fuera = true
    }
  }, [soloFoto])

  const ir = (n, d) => {
    const k = (n + total) % total
    if (k === i) return
    setDir(d ?? (k > i ? 1 : -1))
    setI(k)
  }

  return (
    <section className={`pla ${mal ? 'pla--mal' : ''} ${lista ? 'pla--lista' : ''}`} id="plasticos" aria-labelledby="pla-title">
      <div className="pla-cielo" ref={cielo}>
        {abierta && !soloFoto && (
          <Resguardo onFallo={alRendirse}>
            <Suspense fallback={null}>
              <Escena tipo={i} dir={dir} mal={mal} marco={marco} quieto={quieto} onListo={alListo} onLento={alRendirse} />
            </Suspense>
          </Resguardo>
        )}
      </div>
      <div className="pla-marco" ref={marco}>
        <Foto3D src={`/plasticos/foto-${p.code}-${mal ? 'mal' : 'bien'}.webp`} medio={[1.95, 1.5]} ancho={3.2} oculta={lista} />
      </div>

      <div className="pla-intro">
        <h2 id="pla-title">Conoce tu plástico</h2>
        <p>
          Cada envase lleva un número del 1 al 7. Ese número dice de qué está hecho, qué daño hace en la calle o en el mar
          y en qué puede transformarse si lo recuperas.
        </p>
      </div>

      <div className="pla-tipos">
        <button type="button" className="pla-flecha" onClick={() => ir(i - 1, -1)} aria-label="Plástico anterior">
          ‹
        </button>
        <div className="pla-minis" role="group" aria-label="Elegir tipo de plástico">
          {plasticos.map((x, k) => (
            <button key={x.code} type="button" aria-pressed={k === i} aria-label={`Tipo ${x.code}, ${x.sigla}`} onClick={() => ir(k)}>
              <img src={`/plasticos/${x.code}.webp`} alt="" width="88" height="88" />
              <b>{x.code}</b>
            </button>
          ))}
        </div>
        <button type="button" className="pla-flecha" onClick={() => ir(i + 1, 1)} aria-label="Plástico siguiente">
          ›
        </button>
      </div>

      <div className="pla-ficha" aria-live="polite">
        <div key={p.code} className="pla-cambia">
          <h3>
            <strong>{p.sigla}</strong>
            {p.nombre}
          </h3>
          <h4>Dónde lo encuentras</h4>
          <p>{p.donde}</p>
          <h4 className="pla-alerta">Si no se regula</h4>
          <p>{p.efecto}</p>
          <h4 className="pla-vida">En qué se transforma</h4>
          <p>
            {p.vida}{' '}
            <a href={fuenteVida} target="_blank" rel="noreferrer">
              Fuente
            </a>
          </p>
          <p className="pla-recicla">
            <span className={`pla-sello pla-sello--${p.recicla}`}>{reciclaje[p.recicla]}</span>
            {p.nota}
          </p>
        </div>
      </div>

      <div className="pla-futuro">
        <div className="pla-clima" role="group" aria-label="Cómo queda el planeta">
          <button type="button" aria-pressed={mal} onClick={() => setMal(true)}>
            Sin regular
          </button>
          <button type="button" aria-pressed={!mal} onClick={() => setMal(false)}>
            Con regulación
          </button>
        </div>
        <p aria-live="polite">
          <strong>{dato.valor}</strong> {dato.texto}{' '}
          <a href={futuro.fuente} target="_blank" rel="noreferrer">
            Fuente: PNUMA, 2021
          </a>
        </p>
      </div>
      {!soloFoto && (
        <p className="pla-gira" aria-hidden="true">
          Arrastra para girar
        </p>
      )}
    </section>
  )
}
