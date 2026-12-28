import { useRef, useState } from 'react'
import { cleanPoints, prices, zones } from '../../data/acopio'
import { levels } from '../../data/comunidad'
import { kilos, pesos } from '../../data/formato'
import Icon from '../panel/Icon'
import { LevelDot } from '../panel/Piezas'

export default function Cartelera({ openScreen }) {
  const board = useRef(null)
  const [error, setError] = useState('')
  const byPriority = zones.filter((z) => z.level).sort((a, b) => b.level - a.level)

  const open = () =>
    board.current.requestFullscreen().catch(() => setError('Este navegador no permite la pantalla completa.'))

  const choose = (zone) => openScreen('entregar', { step: 0, person: '', zone, bag: '' })

  return (
    <>
      <div className="aco-bar">
        <p className={error ? 'com-error' : 'com-help'} role="status">
          {error || 'Ábrela en un televisor o en una tablet a la entrada.'}
        </p>
        <button type="button" className="ges-btn" onClick={open}>
          <Icon name="screen" size={18} /> Pantalla completa
        </button>
      </div>

      <div className="ges-columns aco-board" ref={board}>
        <section className="com-card">
          <h2>¿A dónde ir hoy?</h2>
          <ol className="aco-zones">
            {byPriority.map((z) => (
              <li key={z.name}>
                <LevelDot level={z.level} />
                <span>
                  <b>{z.name}</b>
                  {levels[z.level - 1].label}, quedan {kilos(z.now)}
                </span>
                {z.level >= 4 && <em>+{pesos(Number(prices.bonus))} por kg</em>}
              </li>
            ))}
          </ol>
        </section>

        <section className="com-card">
          <h2>Material limpio para recoger</h2>
          <p className="aco-ready">
            <strong>{kilos(cleanPoints.reduce((sum, p) => sum + p.kg, 0))}</strong> listos en {cleanPoints.length} puntos
          </p>
          {!cleanPoints.length && <p className="com-help">Hoy no hay material publicado por hoteles o comercios.</p>}
          <ul className="ges-rows">
            {cleanPoints.map((p) => (
              <li key={p.name}>
                <span>
                  <b>{p.name}</b>
                  {p.kg ? kilos(p.kg) : `${p.bags} bolsas`} de {p.type}, Grado {p.grade}
                </span>
                <button
                  type="button"
                  className="ges-btn ges-btn--line"
                  aria-label={`Elegir ${p.name} como destino`}
                  onClick={() => choose(p.name)}
                >
                  Elegir destino
                </button>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </>
  )
}
