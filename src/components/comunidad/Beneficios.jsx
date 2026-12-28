import { useEffect, useState } from 'react'
import { api } from '../../api'
import { Title } from '../panel/Piezas'
import { ContributionKpis } from './Piezas'

// Los reportes verificados se convierten en premios: cada premio pide un número de reportes.
export default function Beneficios({ reports }) {
  const [data, setData] = useState(null)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const load = () =>
    api('/comunidad/beneficios')
      .then(setData)
      .catch((e) => setError(e.message))

  useEffect(() => {
    load()
  }, [])

  const redeem = async (prize) => {
    setBusy(true)
    setError('')
    setMessage('')
    try {
      const { codigo } = await api(`/comunidad/beneficios/${prize.id}/canjear`, { method: 'POST' })
      setMessage(`¡Listo! Canjeaste ${prize.nombre}. Muestra el código ${codigo} para reclamarlo.`)
      await load()
    } catch (e) {
      setError(e.message)
    } finally {
      setBusy(false)
    }
  }

  const next = data?.siguiente
  const goal = next?.reportes_requeridos ?? 0
  const done = next ? goal - next.faltan : 0

  return (
    <>
      <Title text="Cada reporte verificado te acerca a un beneficio.">Tu aporte vale</Title>
      <ContributionKpis reports={reports} />
      {message && (
        <p className="com-sent" role="status">
          {message}
        </p>
      )}
      {error && (
        <p className="com-error" role="alert">
          {error}
        </p>
      )}
      {!data && !error && <p className="com-help">Cargando tus premios…</p>}
      {data && (
        <>
          <section className="com-card com-next">
            <h2>
              {next
                ? data.saldo
                  ? `Tienes ${data.saldo} ${data.saldo === 1 ? 'reporte verificado' : 'reportes verificados'} para canjear`
                  : 'Empieza a sumar para tu primer premio'
                : '¡Ya te alcanza para todos los premios!'}
            </h2>
            {next && (
              <>
                <p>
                  {next.faltan === 1 ? 'Te falta 1 reporte verificado' : `Te faltan ${next.faltan} reportes verificados`}{' '}
                  para {next.nombre}: llevas {done} de {goal}.
                </p>
                <div className="com-ticks" aria-hidden="true">
                  {Array.from({ length: goal }, (_, i) => (
                    <i key={i} className={i < done ? 'on' : undefined} />
                  ))}
                </div>
              </>
            )}
          </section>
          <ul className="com-benefits">
            {data.premios.map((p) => (
              <li key={p.id} className="com-card">
                {p.imagen && <img src={p.imagen} alt="" />}
                <h2>{p.nombre}</h2>
                <p>{p.descripcion}</p>
                <p>
                  <b>{p.reportes_requeridos} reportes verificados</b> · {p.patrocinador}
                </p>
                <button
                  type="button"
                  className="ges-btn"
                  style={{ marginTop: 10, width: '100%' }}
                  disabled={!p.alcanza || busy}
                  onClick={() => redeem(p)}
                >
                  {p.alcanza ? 'Canjear' : `Te faltan ${p.faltan}`}
                </button>
              </li>
            ))}
          </ul>
          {data.canjes.length > 0 && (
            <section className="com-card">
              <h2>Premios que ya canjeaste</h2>
              <ul className="com-help" style={{ display: 'grid', gap: 6, paddingTop: 8, listStyle: 'none' }}>
                {data.canjes.map((c) => (
                  <li key={c.id}>
                    <b>{c.nombre}</b> · código {c.codigo} · {new Date(c.creado_en).toLocaleDateString('es-CO')}
                  </li>
                ))}
              </ul>
            </section>
          )}
        </>
      )}
    </>
  )
}
