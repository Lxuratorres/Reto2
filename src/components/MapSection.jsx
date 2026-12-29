import { useState, useEffect, useRef, useMemo } from 'react'
import { capas, niveles, paises, paisPorId, nivelDe, anio, coordenadas, mundial } from '../data/contaminacion'
import { ligero, pantallaQuieta, quieto, redLenta, redMinima } from '../utils/equipo'
import Foto3D from './Foto3D'
import './MapSection.css'

// En un equipo que no pudo con el globo, las visitas siguientes abren de una vez con la foto
let pesado = false

const Fuente = ({ f, children }) => (
  <a className="mon-fuente" href={f.url} target="_blank" rel="noreferrer">
    {children || `Fuente: ${f.corto}`}
  </a>
)

function Produccion() {
  const { produccion: d } = mundial
  const x = (y) => ((y - 1950) / 69) * 220
  const y = (v) => 58 - (v / 460) * 52
  const linea = d.map(([a, v], i) => `${i ? 'L' : 'M'}${x(a).toFixed(1)} ${y(v).toFixed(1)}`).join(' ')
  return (
    <svg className="mon-linea" viewBox="0 0 224 62" preserveAspectRatio="none" role="img" aria-label="La producción mundial de plástico pasó de 2 millones de toneladas en 1950 a 460 millones en 2019">
      <defs>
        <linearGradient id="mon-area" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#2e783f" stopOpacity="0.38" />
          <stop offset="1" stopColor="#2e783f" stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={`${linea} L220 58 L0 58 Z`} fill="url(#mon-area)" />
      <path className="mon-trazo" d={linea} pathLength="1" />
      <circle cx="220" cy={y(460)} r="3" />
    </svg>
  )
}

// Del dato mundial a lo que se puede hacer en la propia calle
const Actua = () => (
  <div className="mon-actua">
    <strong>¿Hay residuos acumulados en tu barrio?</strong>
    Tómale una foto y repórtalo. Al verificarlo, queda en el mapa de zonas de Cartagena.
    <br />
    <a href="#registro">Reportar un punto</a>
  </div>
)

export default function MapSection() {
  const [capaId, setCapaId] = useState('mar')
  const [id, setId] = useState(null)
  const [pasa, setPasa] = useState(null)
  const [listo, setListo] = useState(false)
  const [soloFoto, setSoloFoto] = useState(() => pesado || redMinima())
  const [graficos, setGraficos] = useState(false)
  const lienzo = useRef(null)
  const marco = useRef(null)
  const etiqueta = useRef(null)
  const globo = useRef(null)

  const capa = capas.find((c) => c.id === capaId)
  const pais = id && paisPorId.get(id)

  const lista = useMemo(() => {
    const con = paises.filter((p) => p[capaId]).map((p) => ({ p, v: p[capaId][0] }))
    con.sort((a, b) => b.v - a.v)
    const max = con[0].v
    return con.map(({ p, v }) => {
      const nivel = nivelDe(capa, v)
      return { id: p.id, p, valor: v, nivel, peso: Math.sqrt(v / max), color: niveles[nivel].color }
    })
  }, [capaId, capa])

  const inicio = useRef({ lista, id })
  useEffect(() => {
    inicio.current = { lista, id }
  })

  useEffect(() => {
    if (soloFoto) return
    let fuera = false
    async function abrir() {
      try {
        await pantallaQuieta(lienzo.current)
        if (fuera) return
        const [{ crearGlobo }, mundo] = await Promise.all([
          import('./monitor/globo'),
          fetch('/monitor/mundo.json').then((r) => r.json()),
        ])
        if (fuera || !lienzo.current) return
        const g = crearGlobo({
          canvas: lienzo.current,
          marco: marco.current,
          etiqueta: etiqueta.current,
          paises,
          mundo,
          texturas: ligero || redLenta() ? '/monitor/tierra-movil.webp' : '/monitor/tierra.webp',
          quieto,
          onElegir: setId,
          onPasar: setPasa,
          onListo: () => setListo(true),
          onLento() {
            pesado = true
            setListo(false)
            setSoloFoto(true)
          },
        })
        globo.current = g
        g.capa(inicio.current.lista)
        if (inicio.current.id) g.elegir(inicio.current.id)
      } catch (err) {
        console.warn('No se pudo mostrar el globo:', err)
        if (!fuera) setSoloFoto(true)
      }
    }
    abrir()
    return () => {
      fuera = true
      globo.current?.cerrar()
      globo.current = null
    }
  }, [soloFoto])

  useEffect(() => {
    globo.current?.capa(lista)
  }, [lista])

  useEffect(() => {
    if (id) setGraficos(false)
    globo.current?.elegir(id)
  }, [id])

  const criticos = lista.filter((x) => x.nivel === 3).length
  const regiones = new Set(lista.filter((x) => x.nivel >= 2).map((x) => x.p.r)).size
  const puesto = pais ? lista.findIndex((x) => x.id === id) : -1
  const actual = puesto >= 0 ? lista[puesto] : null
  const pasaItem = pasa && lista.find((x) => x.id === pasa.id)

  return (
    <section className={`monitor ${graficos ? 've-graficos' : ''}`} id="mapa" aria-labelledby="map-title">
      <div className="mon-cielo">
        {!soloFoto && <canvas ref={lienzo} aria-hidden="true" />}
        <div ref={etiqueta} className="mon-etiqueta" aria-hidden="true">
          <span>
            {pais?.n}
            {actual && <b>{capa.breve(actual.valor)}</b>}
          </span>
        </div>
        {pasa && pasa.id !== id && (
          <div className="mon-pasa" style={{ left: pasa.x, top: pasa.y }} aria-hidden="true">
            <strong>{paisPorId.get(pasa.id).n}</strong>
            {pasaItem ? capa.breve(pasaItem.valor) : 'Sin dato'}
          </div>
        )}
      </div>

      <div className="mon-marco" ref={marco}>
        <Foto3D src="/monitor/globo.webp" medio={[1.14, 1.16]} ancho={1.36} oculta={listo} />
      </div>

      <div className="mon-izq">
        <h2 id="map-title">¿Dónde se acumulan los residuos del mundo?</h2>

        <label className="mon-buscar">
          <span className="visually-hidden">Elegir un país</span>
          <select value={id || ''} onChange={(e) => setId(e.target.value || null)}>
            <option value="">Vista global</option>
            {paises.map((p) => (
              <option key={p.id} value={p.id}>
                {p.n}
              </option>
            ))}
          </select>
        </label>

        <div className="mon-ver" role="group" aria-label="Contenido del panel">
          <button type="button" aria-pressed={!graficos} onClick={() => setGraficos(false)}>
            {pais ? 'País' : 'Resumen'}
          </button>
          <button type="button" aria-pressed={graficos} onClick={() => setGraficos(true)}>
            Gráficos
          </button>
        </div>

        <div className="mon-panel mon-ficha" key={`${id}-${id ? capaId : ''}`} aria-live="polite">
          {pais ? (
            <>
              <div className="mon-nombre">
                <h3>{pais.n}</h3>
                <button type="button" onClick={() => setId(null)} aria-label="Volver a la vista global">
                  ✕
                </button>
              </div>
              <p className="mon-lugar">
                {pais.r}
                <br />
                {coordenadas(pais.p)}
              </p>
              <p className="mon-problema">{capa.problema}</p>
              {actual ? (
                <>
                  <p className="mon-dato" style={{ '--nivel': niveles[actual.nivel].tinta }}>
                    <strong>{capa.dato(actual.valor)[0]}</strong>
                    {capa.dato(actual.valor)[1]}
                  </p>
                  {capa.cortes && (
                    <p className="mon-nivel" style={{ '--nivel': niveles[actual.nivel].tinta }}>
                      Nivel {niveles[actual.nivel].nombre.toLowerCase()}, puesto {puesto + 1} de {lista.length} países
                    </p>
                  )}
                  <p className="mon-texto">{capa.texto(pais)}</p>
                  <dl>
                    <div>
                      <dt>Año</dt>
                      <dd>{anio(capa, pais)}</dd>
                    </div>
                    <div>
                      <dt>Fuente</dt>
                      <dd>
                        <Fuente f={capa.fuente}>{capa.fuente.nombre}</Fuente>
                      </dd>
                    </div>
                    <div>
                      <dt>Método</dt>
                      <dd>{capa.metodo}</dd>
                    </div>
                  </dl>
                </>
              ) : (
                <p className="mon-texto">
                  La fuente no publica un dato completo de este indicador para {pais.n}. Prueba con otro indicador.
                </p>
              )}
              {id === 'COL' && <Actua />}
            </>
          ) : (
            <>
              <Actua />
              <button type="button" className="mon-cerca" onClick={() => setId('COL')}>
                Ver cómo está Colombia
              </button>
              <h3>Resumen mundial</h3>
              <ul className="mon-resumen">
                {mundial.resumen.map((r) => (
                  <li key={r.valor}>
                    <strong>{r.valor}</strong>
                    <span>{r.texto}</span>
                  </li>
                ))}
              </ul>
              <Fuente f={mundial.fuenteResumen} />
              <h4>Valores más altos: {capa.boton.toLowerCase()}</h4>
              <ol className="mon-top">
                {lista.slice(0, 5).map((x) => (
                  <li key={x.id}>
                    <button type="button" onClick={() => setId(x.id)}>
                      <i style={{ background: x.color }} aria-hidden="true" />
                      <span>{x.p.n}</span>
                      <b>{capa.breve(x.valor)}</b>
                    </button>
                  </li>
                ))}
              </ol>
            </>
          )}
        </div>
      </div>

      <div className="mon-der">
        <div className="mon-panel mon-cifras">
          <p>
            <strong key={`a${capaId}`}>{lista.length}</strong>países con dato
          </p>
          <p>
            {capa.cortes ? (
              <>
                <strong key={`b${capaId}`}>{criticos}</strong>en nivel crítico
              </>
            ) : (
              <>
                <strong>{capa.breve(paisPorId.get('COL').gen[0])}</strong>al día en Colombia
              </>
            )}
          </p>
          <p>
            <strong key={`c${capaId}`}>{capa.cortes ? regiones : 217}</strong>
            {capa.cortes ? 'regiones con problemas' : 'economías en el informe'}
          </p>
          <p>
            <strong>{capa.fuente.corto.match(/\d{4}/)[0]}</strong>última actualización
          </p>
        </div>

        <div className="mon-panel">
          <h3>Plástico producido en el mundo</h3>
          <p className="mon-mini">
            <strong>460</strong> millones de toneladas en 2019
          </p>
          <Produccion />
          <div className="mon-ejes" aria-hidden="true">
            <span>1950</span>
            <span>2019</span>
          </div>
          <Fuente f={mundial.fuenteProduccion} />
        </div>

        <div className="mon-panel">
          <h3>Destino del plástico, 2019</h3>
          <div className="mon-barra" aria-hidden="true">
            {mundial.destino.map((d) => (
              <i key={d.nombre} style={{ flexGrow: d.valor, background: d.color }} />
            ))}
          </div>
          <ul className="mon-destino">
            {mundial.destino.map((d) => (
              <li key={d.nombre}>
                <i style={{ background: d.color }} aria-hidden="true" />
                {d.nombre}
                <b>{d.valor} %</b>
              </li>
            ))}
          </ul>
          <Fuente f={mundial.fuenteDestino} />
        </div>

        <div className="mon-panel mon-continentes">
          <h3>Plástico fluvial al mar, 2019</h3>
          <ul>
            {mundial.continentes.map(([n, v]) => (
              <li key={n}>
                <span>{n}</span>
                <i aria-hidden="true">
                  <u style={{ '--v': v / 81 }} />
                </i>
                <b>{String(v).replace('.', ',')} %</b>
              </li>
            ))}
          </ul>
          <Fuente f={mundial.fuenteContinentes} />
        </div>
      </div>

      <div className="mon-pie">
        <div className="mon-zoom" hidden={soloFoto} role="group" aria-label="Mover el globo">
          <button type="button" onClick={() => globo.current?.girar(-30)} aria-label="Girar a la izquierda">‹</button>
          <button type="button" onClick={() => globo.current?.acercar(1 / 1.4)} aria-label="Alejar">−</button>
          <button type="button" onClick={() => globo.current?.acercar(1.4)} aria-label="Acercar">+</button>
          <button type="button" onClick={() => globo.current?.girar(30)} aria-label="Girar a la derecha">›</button>
        </div>
        <div className="mon-capas" role="group" aria-label="Indicador que muestra el globo">
          {capas.map((c) => (
            <button key={c.id} type="button" aria-pressed={c.id === capaId} onClick={() => setCapaId(c.id)}>
              {c.boton}
            </button>
          ))}
        </div>
        <ul className="mon-leyenda">
          {capa.cortes ? (
            niveles.map((n, i) => (
              <li key={n.nombre}>
                <i style={{ background: n.color }} aria-hidden="true" />
                {n.nombre}{' '}
                <span>
                  {i ? `desde ${capa.cortes[i - 1].toLocaleString('es-CO')}` : `menos de ${capa.cortes[0]}`}
                </span>
              </li>
            ))
          ) : (
            <li>
              <i style={{ background: niveles[0].color }} aria-hidden="true" />
              Información general, sin niveles de alerta
            </li>
          )}
          <li className="mon-unidad">{capa.unidad}</li>
        </ul>
        <p className="mon-nota">
          Los rangos de color son propios de este mapa, no una calificación oficial. Las líneas unen los ocho valores más
          altos. Mapa base: NASA y Natural Earth.
        </p>
      </div>
    </section>
  )
}
