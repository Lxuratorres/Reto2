import { useEffect, useState } from 'react'
import { api } from '../api'
import { kilos } from '../data/formato'
import './panel/Panel.css'

// Historial público del QR de un lote (#lote/HV-24031). No pide sesión.
const names = {
  recolectado: 'Recolectado',
  verificado: 'Verificado',
  publicado: 'Publicado',
  reservado: 'Reservado',
  vendido: 'Vendido',
  entregado: 'Entregado',
}
const date = (iso) =>
  new Date(iso).toLocaleString('es-CO', { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' })

export default function Lote({ code }) {
  const [lot, setLot] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    api(`/lotes/${encodeURIComponent(code ?? '')}`)
      .then(setLot)
      .catch((e) => setError(e.message))
  }, [code])

  return (
    <div className="com" style={{ display: 'block', minHeight: '100vh', padding: 16 }}>
      <main style={{ display: 'grid', gap: 12, maxWidth: 640, margin: '0 auto' }}>
        <a className="logo" href="#inicio">
          <img src="/logo.webp" alt="Heroica Verde, ir al inicio" width="510" height="160" style={{ height: 44, width: 'auto' }} />
        </a>
        {!lot && (
          <p className={error ? 'com-error' : 'com-help'} role="status">
            {error || 'Buscando el lote…'}
          </p>
        )}
        {lot && (
          <>
            <section className="com-card">
              <p className="com-help">Lote {lot.codigo}</p>
              <h1 style={{ fontSize: '1.5rem' }}>
                {kilos(lot.kg)} de {lot.material}, Grado {lot.grado}
              </h1>
              <p>
                <b>{names[lot.estado]}</b> · Sirve para {lot.destino_recomendado.toLowerCase()}
              </p>
              <p className="com-help">Verificado en {lot.acopio}. Lo recolectaron {lot.recicladores} recicladores de oficio.</p>
            </section>
            <section className="com-card">
              <h2>De dónde viene</h2>
              <ul style={{ display: 'grid', gap: 6, paddingTop: 8, listStyle: 'none' }}>
                {lot.origenes.map((o) => (
                  <li key={o.lugar + o.tipo}>
                    <b>{o.lugar}</b> · {o.tipo} · {kilos(o.kg)}
                  </li>
                ))}
              </ul>
            </section>
            <section className="com-card">
              <h2>Su recorrido</h2>
              <ol style={{ display: 'grid', gap: 10, paddingTop: 8, listStyle: 'none' }}>
                {lot.eventos.map((e, i) => (
                  <li key={i} style={{ display: 'grid', gap: 2, paddingLeft: 12, borderLeft: '4px solid var(--green)' }}>
                    <b>{names[e.estado]}</b>
                    <span>
                      {e.lugar} · {e.actor}
                    </span>
                    <small className="com-help">{date(e.fecha)}</small>
                  </li>
                ))}
              </ol>
            </section>
          </>
        )}
      </main>
    </div>
  )
}
