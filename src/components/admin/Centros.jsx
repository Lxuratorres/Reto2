import { useState } from 'react'
import { openFile } from '../../api'
import { centerStatus, decideCenter, loadCenters } from '../../data/centrosApi'
import { dateTime } from '../../data/formato'
import { Facts, Field } from '../panel/Piezas'
import '../panel/Centro.css'

function Card({ center, onDecide }) {
  const [reason, setReason] = useState(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [label, tone] = centerStatus[center.estado]

  const decide = async (ok) => {
    setBusy(true)
    setError('')
    try {
      await onDecide(ok, reason?.trim())
      setReason(null)
    } catch (e) {
      setError(e.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <li className="com-card cen-stack">
      <div className="cen-row" style={{ justifyContent: 'space-between' }}>
        <h2>{center.nombre}</h2>
        <span className={`com-status ${tone}`}>{label}</span>
      </div>
      <div className="ges-columns">
        <Facts
          items={[
            ['Código', center.codigo],
            ['NIT', center.nit || 'Sin registrar'],
            ['Dirección', center.direccion || 'Sin registrar'],
            ['Representante', center.representante || 'Sin registrar'],
            ['Contacto', [center.telefono, center.correo].filter(Boolean).join(' · ') || 'Sin registrar'],
            ['Recibe', center.materiales || 'Sin registrar'],
            ['Inscrito', dateTime(center.inscrito_en)],
          ]}
        />
        <div className="cen-stack">
          <h3>Documentos</h3>
          <ul className="cen-list">
            {center.documentos.map((d) => (
              <li key={d.id}>
                <span>
                  <b>{d.nombre}</b>
                  <small>
                    {d.archivo} · {dateTime(d.creado_en)}
                  </small>
                </span>
                <button
                  type="button"
                  className="ges-btn ges-btn--line"
                  aria-label={`Ver ${d.nombre} de ${center.nombre}`}
                  onClick={() => openFile(`/centros/documentos/${d.id}`).catch((e) => setError(e.message))}
                >
                  Ver
                </button>
              </li>
            ))}
          </ul>
          {!center.documentos.length && <p className="com-help">No ha subido documentos.</p>}
          {center.faltan.length > 0 && <p className="com-help">No ha presentado: {center.faltan.join(', ')}.</p>}
        </div>
      </div>
      {center.motivo && <p className="com-help">Motivo del rechazo: {center.motivo}</p>}
      {error && (
        <p className="com-error" role="alert">
          {error}
        </p>
      )}
      {reason === null ? (
        <div className="cen-row">
          {center.estado !== 'aprobado' && (
            <button type="button" className="ges-btn" disabled={busy || center.faltan.length > 0} onClick={() => decide(true)}>
              Aprobar centro
            </button>
          )}
          {center.estado !== 'rechazado' && (
            <button type="button" className="ges-btn ges-btn--line" disabled={busy} onClick={() => setReason('')}>
              {center.estado === 'aprobado' ? 'Quitar aprobación' : 'Rechazar'}
            </button>
          )}
        </div>
      ) : (
        <div className="cen-stack">
          <Field label="¿Por qué? El centro lo va a leer" value={reason} onValue={setReason} maxLength={300} placeholder="Ej.: el RUT no se lee, súbelo de nuevo" />
          <div className="cen-row">
            <button type="button" className="ges-btn" disabled={busy || reason.trim().length < 5} onClick={() => decide(false)}>
              Confirmar
            </button>
            <button type="button" className="ges-btn ges-btn--line" onClick={() => setReason(null)}>
              Cancelar
            </button>
          </div>
        </div>
      )}
    </li>
  )
}

export default function Centros({ data, save }) {
  const decide = (center) => async (ok, reason) => {
    await decideCenter(center, ok, reason)
    save({ ...data, centers: await loadCenters() }, ok ? `${center.nombre} quedó aprobado.` : `${center.nombre} quedó rechazado.`)
  }
  return data.centers.length ? (
    <ul className="cen-stack" style={{ padding: 0, margin: 0, listStyle: 'none' }}>
      {data.centers.map((c) => (
        <Card key={c.id} center={c} onDecide={decide(c)} />
      ))}
    </ul>
  ) : (
    <section className="com-card">
      <p className="com-help">Todavía no se ha inscrito ningún centro.</p>
    </section>
  )
}
