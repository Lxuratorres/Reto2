import { useState } from 'react'
import { openFile } from '../../api'
import { askReview, sendDocument } from '../../data/centrosApi'
import { dateTime } from '../../data/formato'
import { Facts, Field } from '../panel/Piezas'
import { enlace, QrEnlace } from '../panel/Qr'

const messages = {
  pendiente: ['Tu centro está en revisión', 'El administrador está revisando tus documentos. Mientras tanto puedes agregar los que falten.'],
  aprobado: ['Tu centro está aprobado', 'Ya puedes operar. Las empresas pueden comprobarlo con tu ficha pública.'],
  rechazado: ['Hay algo por corregir', 'Sube de nuevo lo que haga falta y pide otra revisión.'],
}

// Datos, documentos y validación. Es la única pantalla abierta mientras el centro no está aprobado
export default function MiCentro({ data, run }) {
  const { center } = data
  const [type, setType] = useState(center.tipos_documento.find((t) => center.faltan.includes(t.etiqueta))?.valor ?? 'registro_eca')
  const [file, setFile] = useState(null)
  const [error, setError] = useState('')
  const [title, text] = messages[center.estado]
  const url = enlace(`centro/${center.codigo}`)

  const upload = async (e) => {
    e.preventDefault()
    const form = e.currentTarget
    if (await run(() => sendDocument(type, file), 'Documento guardado.')) {
      form.reset()
      setFile(null)
    }
  }

  const open = (doc) => openFile(`/centros/documentos/${doc.id}`).catch((e) => setError(e.message))

  return (
    <>
      <div className={`cen-state cen-state--${center.estado}`}>
        <b>{title}</b>
        <p>{text}</p>
        {center.motivo && (
          <p>
            <b>Lo que dijo el administrador:</b> {center.motivo}
          </p>
        )}
        <div className="cen-row" style={{ marginTop: 10 }}>
          {center.estado === 'rechazado' && (
            <button type="button" className="ges-btn" onClick={() => run(askReview, 'Enviaste tu centro a revisión.')}>
              Pedir otra revisión
            </button>
          )}
          {center.estado !== 'aprobado' && (
            <button type="button" className="ges-btn ges-btn--line" onClick={() => window.location.reload()}>
              Actualizar estado
            </button>
          )}
        </div>
      </div>
      <div className="ges-columns">
        <section className="com-card cen-stack">
          <h2>{center.nombre}</h2>
          <Facts
            items={[
              ['Código', center.codigo],
              ['NIT', center.nit || 'Sin registrar'],
              ['Dirección', center.direccion || 'Sin registrar'],
              ['Horario', center.horario || 'Sin registrar'],
              ['Recibe', center.materiales || 'Sin registrar'],
              ['Representante', center.representante || 'Sin registrar'],
              ['Aprobado', center.estado === 'aprobado' ? (center.validado_en ? dateTime(center.validado_en) : 'Lo creó el administrador') : 'Todavía no'],
            ]}
          />
          {center.estado === 'aprobado' && (
            <div className="cen-row">
              <div className="cen-qr">
                <QrEnlace url={url} label="QR de la ficha pública del centro" />
              </div>
              <div className="cen-stack">
                <b>Ficha verificable</b>
                <span className="com-help">Compártela con las empresas que te compran.</span>
                <a className="com-link" href={`#centro/${center.codigo}`} target="_blank" rel="noreferrer">
                  Abrir ficha pública
                </a>
              </div>
            </div>
          )}
        </section>
        <section className="com-card cen-stack">
          <h2>Documentos</h2>
          {center.faltan.length > 0 && <p className="com-error">Falta: {center.faltan.join(', ')}.</p>}
          <ul className="cen-list">
            {center.documentos.map((d) => (
              <li key={d.id}>
                <span>
                  <b>{d.nombre}</b>
                  <small>
                    {d.archivo} · {dateTime(d.creado_en)}
                  </small>
                </span>
                <button type="button" className="com-link" aria-label={`Ver ${d.nombre}`} onClick={() => open(d)}>
                  Ver
                </button>
              </li>
            ))}
          </ul>
          {!center.documentos.length && <p className="com-help">Todavía no hay documentos cargados.</p>}
          <p className="com-error" role="alert">
            {error}
          </p>
          <form className="cen-stack" onSubmit={upload}>
            <Field label="Agregar documento">
              <select value={type} onChange={(e) => setType(e.target.value)}>
                {center.tipos_documento.map((t) => (
                  <option key={t.valor} value={t.valor}>
                    {t.etiqueta}
                    {t.obligatorio ? ' (obligatorio)' : ''}
                  </option>
                ))}
              </select>
            </Field>
            <label className="cen-file">
              <span>Archivo</span>
              <input type="file" accept=".pdf,.jpg,.jpeg,.png" onChange={(e) => setFile(e.target.files[0] ?? null)} />
              <small>PDF, JPG o PNG de hasta 10 MB</small>
            </label>
            <button type="submit" className="ges-btn" disabled={!file}>
              Guardar documento
            </button>
          </form>
        </section>
      </div>
    </>
  )
}
