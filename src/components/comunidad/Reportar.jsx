import { useState } from 'react'
import { levels, myZone, nearestZone, wasteTypes, zoneNames } from '../../data/comunidad'
import Icon from '../panel/Icon'
import { Kpi, LevelDot, Title } from '../panel/Piezas'
import ZoneMap from '../panel/ZoneMap'
import { ago, CleanProgress, ContributionKpis, NextBenefit, Status } from './Piezas'

function Step({ n, title, done, action, children }) {
  return (
    <section className={`com-card com-step com-step--${n}`}>
      <div className="com-step-head">
        <span className={`com-num ${done ? 'done' : ''}`}>{done ? <Icon name="check" size={16} /> : n}</span>
        <h2>
          <span className="visually-hidden">Paso {n}: </span>
          {title}
          {done && <span className="visually-hidden"> (listo)</span>}
        </h2>
        {action}
      </div>
      {children}
    </section>
  )
}

const joinList = (list) => new Intl.ListFormat('es', { type: 'conjunction' }).format(list)

export default function Reportar({ draft, setDraft, onSend, reports }) {
  const [photoError, setPhotoError] = useState('')
  const [gps, setGps] = useState({ loading: false, message: '' })
  const [sending, setSending] = useState(false)
  const [sendError, setSendError] = useState('')
  const { photo, zone, fromGps, level, waste, reference } = draft
  const update = (changes) => setDraft((d) => ({ ...d, ...changes }))

  const missing = [!photo && 'la foto', !zone && 'el lugar', !level && 'el nivel'].filter(Boolean)

  const onPhoto = (e) => {
    const file = e.target.files[0]
    e.target.value = ''
    if (!file) return
    if (!file.type.startsWith('image/')) {
      setPhotoError('Ese archivo no es una foto. Elige una imagen.')
      return
    }
    setPhotoError('')
    if (photo) URL.revokeObjectURL(photo)
    update({ photo: URL.createObjectURL(file), file })
  }

  const onPhotoBroken = () => {
    update({ photo: '', file: null })
    setPhotoError('No pudimos abrir esa foto. Prueba con una JPG o PNG.')
  }

  const locate = () => {
    if (!navigator.geolocation) {
      setGps({ loading: false, message: 'Tu navegador no da la ubicación. Elige el barrio en la lista.' })
      return
    }
    setGps({ loading: true, message: '' })
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        const found = nearestZone(coords.latitude, coords.longitude)
        if (found) update({ zone: found, fromGps: true })
        setGps({
          loading: false,
          message: found ? '' : 'Estás lejos de las zonas del mapa. Elige el barrio en la lista.',
        })
      },
      () => setGps({ loading: false, message: 'No pudimos leer tu ubicación. Elige el barrio en la lista.' }),
      { enableHighAccuracy: true, timeout: 10000 },
    )
  }

  const onSubmit = async (e) => {
    e.preventDefault()
    if (missing.length || sending) return
    setSending(true)
    setSendError('')
    try {
      await onSend()
    } catch (error) {
      setSendError(error.message)
      setSending(false)
    }
  }

  return (
    <>
      <Title eyebrow="Tu comunidad hace la diferencia" text="Sigue los tres pasos en orden y envía tu reporte.">
        ¿Dónde viste basura acumulada?
      </Title>

      <form className="com-report" onSubmit={onSubmit}>
        <div className="com-steps">
          <Step n={1} title="Toma la foto" done={Boolean(photo)}>
            <label className={`com-photo ${photo ? 'com-photo--ready' : ''}`}>
              <input type="file" accept="image/*" onChange={onPhoto} className="visually-hidden" />
              {photo ? (
                <>
                  <img src={photo} alt="Foto que vas a enviar" onError={onPhotoBroken} />
                  <span className="com-photo-change">Cambiar foto</span>
                </>
              ) : (
                <>
                  <i>
                    <Icon name="camera" size={24} />
                  </i>
                  <b>Toma una foto</b>
                  <span>O súbela desde tu galería</span>
                </>
              )}
            </label>
            <p className={photoError ? 'com-error' : 'com-help'} role="status">
              {photoError || 'Que se vea el punto completo, sin personas ni placas.'}
            </p>
          </Step>

          <Step
            n={2}
            title="Confirma el lugar"
            done={Boolean(zone)}
            action={
              <button type="button" className="com-link" onClick={locate} disabled={gps.loading}>
                {gps.loading ? 'Buscando…' : 'Usar mi GPS'}
              </button>
            }
          >
            <ZoneMap zone={zone || undefined} />
            <div className="com-place">
              <label className="com-field">
                <span>Barrio o zona</span>
                <select value={zone} onChange={(e) => update({ zone: e.target.value, fromGps: false })}>
                  <option value="" disabled>
                    Elige el barrio
                  </option>
                  {zoneNames.map((z) => (
                    <option key={z}>{z}</option>
                  ))}
                </select>
              </label>
              {(gps.message || fromGps) && (
                <p className={gps.message ? 'com-error' : 'com-help'} role="status">
                  {gps.message || 'Detectado con tu GPS. Si no es, cámbialo en la lista.'}
                </p>
              )}
              <label className="com-field">
                <span>
                  Referencia del lugar <small>Opcional</small>
                </span>
                <input
                  type="text"
                  value={reference}
                  maxLength={120}
                  placeholder="Ej.: junto al puente peatonal"
                  onChange={(e) => update({ reference: e.target.value })}
                />
              </label>
            </div>
          </Step>

          <Step n={3} title="Cuenta qué ves" done={Boolean(level)}>
            <fieldset className="com-levels">
              <legend className="visually-hidden">¿Qué tanta basura hay?</legend>
              {levels.map((l) => (
                <label key={l.id}>
                  <input
                    type="radio"
                    name="level"
                    value={l.id}
                    checked={level === l.id}
                    onChange={() => update({ level: l.id })}
                  />
                  <LevelDot level={l.id} />
                  <span>{l.label}</span>
                </label>
              ))}
            </fieldset>
            <p className="com-help" role="status">
              {level
                ? `${levels[level - 1].label}: ${levels[level - 1].help}`
                : '¿Qué tanta basura hay? Elige de 1, limpia, a 5, crítica.'}
            </p>
            <fieldset className="com-waste">
              <legend>
                ¿Qué residuos hay? <small>Opcional</small>
              </legend>
              {wasteTypes.map((w) => (
                <label key={w}>
                  <input
                    type="checkbox"
                    checked={waste.includes(w)}
                    onChange={() =>
                      update({ waste: waste.includes(w) ? waste.filter((x) => x !== w) : [...waste, w] })
                    }
                  />
                  <span>{w}</span>
                </label>
              ))}
            </fieldset>
          </Step>
        </div>

        <div className="com-send">
          <p id="com-send-help" role="status">
            <b>{missing.length ? `Falta ${joinList(missing)}` : 'Todo listo para enviar'}</b>
            <span className={sendError ? 'com-error' : undefined}>
              {sendError || 'Tu ubicación solo se usa para validar este reporte.'}
            </span>
          </p>
          <button type="submit" disabled={missing.length > 0 || sending} aria-describedby="com-send-help">
            {sending ? 'Enviando…' : 'Enviar reporte'} <Icon name="arrow" size={18} />
          </button>
        </div>
      </form>

      {/* En el celular no hay menú: el resumen va debajo del reporte */}
      <div className="com-mobile-summary">
        <h2>Tu aporte</h2>
        <ContributionKpis reports={reports}>
          <Kpi value={myZone.response} name="tiempo de respuesta" detail="promedio en tu zona" />
        </ContributionKpis>
        <a href="#comunidad/beneficios">
          <NextBenefit reports={reports} />
        </a>
        <section className="com-card com-zone-card">
          <h2>Así va {myZone.name}</h2>
          <ul>
            <li>
              <strong>{myZone.active}</strong>puntos activos
            </li>
            <li>
              <strong>{myZone.neighbors}</strong>vecinos reportando
            </li>
            <li>
              <strong>{myZone.average}</strong>nivel promedio
            </li>
          </ul>
          <CleanProgress />
        </section>
        <section className="com-card">
          <div className="com-step-head">
            <h2>Tus últimos reportes</h2>
            <a className="com-link" href="#comunidad/reportes">
              Ver todos
            </a>
          </div>
          <ul className="com-latest">
            {reports.slice(0, 3).map((r) => (
              <li key={r.id}>
                <span>
                  <b>{r.zone}</b>
                  <small>
                    Nivel {r.level} · {ago(r.days)}
                  </small>
                </span>
                <Status status={r.status} />
              </li>
            ))}
          </ul>
        </section>
        <p className="com-note">Cifras de ejemplo</p>
      </div>
    </>
  )
}
