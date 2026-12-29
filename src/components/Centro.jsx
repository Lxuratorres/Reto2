import { useEffect, useState } from 'react'
import { api } from '../api'
import { dateTime, kilos } from '../data/formato'
import { ImpactoDetalle, ImpactoKpis } from './panel/Impacto'
import { Facts } from './panel/Piezas'
import { enlace, QrEnlace } from './panel/Qr'
import './panel/Panel.css'
import './panel/Gestion.css'
import './panel/Centro.css'

const states = {
  pendiente: 'Este centro se inscribió, pero Heroica Verde todavía no ha revisado sus documentos.',
  rechazado: 'Heroica Verde revisó este centro y no lo aprobó.',
  inactivo: 'Este centro ya no opera en Heroica Verde.',
}

// Ficha pública para comprobar un centro (#centro/CAP-0001). No pide sesión ni muestra datos de personas.
export default function Centro({ code }) {
  const [center, setCenter] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    api(`/centros/${encodeURIComponent(code ?? '')}`)
      .then(setCenter)
      .catch((e) => setError(e.message))
  }, [code])

  return (
    <div className="com cen-page">
      <main>
        <a className="logo cen-no-print" href="#inicio">
          <img src="/logo.webp" alt="Heroica Verde, ir al inicio" width="510" height="160" />
        </a>
        {!center && (
          <p className={error ? 'com-error' : 'com-help'} role="status">
            {error || 'Buscando el centro…'}
          </p>
        )}
        {center && (
          <>
            <section className="com-card cen-stack">
              <div>
                <p className="com-help">Centro de aprovechamiento {center.codigo}</p>
                <h1>{center.nombre}</h1>
              </div>
              <div className={`cen-state ${center.vigente ? '' : 'cen-state--no'}`}>
                <b>{center.vigente ? 'Validado por Heroica Verde' : 'Sin validación vigente'}</b>
                <p>
                  {!center.vigente
                    ? states[center.estado]
                    : center.validado_en
                      ? `El administrador revisó sus documentos: ${dateTime(center.validado_en)}`
                      : 'Lo registró directamente el administrador.'}
                </p>
              </div>
              {center.vigente && (
                <div className="cen-row" style={{ alignItems: 'flex-start', justifyContent: 'space-between' }}>
                  <Facts
                    items={[
                      ['NIT', center.nit || 'Sin registrar'],
                      ['Dirección', center.direccion || 'Sin registrar'],
                      center.horario && ['Horario', center.horario],
                      center.materiales && ['Recibe', center.materiales],
                      ['Documentos revisados', center.documentos.join(', ') || 'Ninguno cargado'],
                    ].filter(Boolean)}
                  />
                  <div className="cen-qr">
                    <QrEnlace url={enlace(`centro/${center.codigo}`)} label="QR de esta ficha" />
                  </div>
                </div>
              )}
              {center.vigente && (
                <button type="button" className="ges-btn ges-btn--line cen-no-print" onClick={() => window.print()}>
                  Imprimir o guardar como PDF
                </button>
              )}
            </section>
            {center.vigente && (
              <>
                <h2>Transparencia</h2>
                <ImpactoKpis data={center.impacto} />
                <ImpactoDetalle data={center.impacto} />
                <section className="com-card">
                  <h2>Lotes certificados</h2>
                  {!center.lotes.length && <p className="com-help">Todavía no ha certificado lotes.</p>}
                  <ul className="cen-list">
                    {center.lotes.map((l) => (
                      <li key={l.codigo}>
                        <span>
                          <b>{l.codigo}</b>
                          {kilos(l.kg)} de {l.material}, Grado {l.grado}
                          <small>Certificado {l.certificado}</small>
                        </span>
                        <a className="com-link" href={`#lote/${l.codigo}`}>
                          Ver lote
                        </a>
                      </li>
                    ))}
                  </ul>
                </section>
              </>
            )}
          </>
        )}
      </main>
    </div>
  )
}
