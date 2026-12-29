import { useEffect, useState } from 'react'
import { api } from '../api'
import { co2, dateTime, kilos, pesos, presentaciones, shortDate } from '../data/formato'
import { Facts } from './panel/Piezas'
import { enlace, QrEnlace } from './panel/Qr'
import './panel/Panel.css'
import './panel/Gestion.css'
import './panel/Centro.css'

// Ficha verificable de un lote (#lote/HV-24031): certificado, centro, origen y recorrido. No pide sesión.
const names = {
  recolectado: 'Recolectado',
  verificado: 'Verificado',
  publicado: 'Publicado',
  reservado: 'Reservado',
  vendido: 'Vendido',
  entregado: 'Entregado',
}
export default function Lote({ code }) {
  const [lot, setLot] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    api(`/lotes/${encodeURIComponent(code ?? '')}`)
      .then(setLot)
      .catch((e) => setError(e.message))
  }, [code])

  return (
    <div className="com cen-page">
      <main>
        <a className="logo cen-no-print" href="#inicio">
          <img src="/logo.webp" alt="Heroica Verde, ir al inicio" width="510" height="160" />
        </a>
        {!lot && (
          <p className={error ? 'com-error' : 'com-help'} role="status">
            {error || 'Buscando el lote…'}
          </p>
        )}
        {lot && (
          <>
            <section className="com-card cen-stack">
              <div>
                <p className="com-help">Lote {lot.codigo}</p>
                <h1>{lot.nombre || `${kilos(lot.kg)} de ${lot.material}, Grado ${lot.grado}`}</h1>
                {lot.descripcion && <p>{lot.descripcion}</p>}
              </div>
              <div className={`cen-state ${lot.certificado && lot.centro.vigente ? '' : 'cen-state--no'}`}>
                <b>
                  {!lot.certificado
                    ? 'Lote sin certificado'
                    : lot.centro.vigente
                      ? 'Lote certificado, de un centro validado'
                      : 'Lote certificado, pero su centro no tiene validación vigente'}
                </b>
                {lot.certificado && (
                  <p>
                    Certificado {lot.certificado.numero}, emitido por {lot.certificado.emisor} el{' '}
                    {shortDate(lot.certificado.fecha)}.
                  </p>
                )}
              </div>
              <div className="cen-row" style={{ alignItems: 'flex-start', justifyContent: 'space-between' }}>
                <Facts
                  items={[
                    ['Material', `${kilos(lot.kg)} de ${lot.material}, Grado ${lot.grado}`],
                    ['Se entrega', presentaciones[lot.presentacion]],
                    ['Estado', names[lot.estado]],
                    ['Sirve para', lot.destino_recomendado.toLowerCase()],
                    [
                      'Centro',
                      <a key="c" className="com-link" href={`#centro/${lot.centro.codigo}`}>
                        {lot.acopio}
                        {lot.centro.nit && `, NIT ${lot.centro.nit}`}
                      </a>,
                    ],
                    ['Lo recolectaron', `${lot.recicladores} ${lot.recicladores === 1 ? 'reciclador' : 'recicladores'} de oficio`],
                    ['Se les pagó', `${pesos(lot.pagado_recicladores)} por este material, sin contar bonos`],
                    ['CO₂ evitado', co2(lot.co2_kg)],
                  ]}
                />
                <div className="cen-qr">
                  <QrEnlace url={enlace(`lote/${lot.codigo}`)} label="QR de esta ficha" />
                </div>
              </div>
              {lot.certificado && (
                <p className="com-note">
                  Huella SHA-256 del archivo, para comprobar que no cambió:{' '}
                  <span className="cen-hash">{lot.certificado.huella}</span>
                </p>
              )}
              <p className="com-note">{lot.metodo_co2}</p>
              <button type="button" className="ges-btn ges-btn--line cen-no-print" onClick={() => window.print()}>
                Imprimir o guardar como PDF
              </button>
            </section>
            <section className="com-card">
              <h2>De dónde viene</h2>
              <ul className="cen-list">
                {lot.origenes.map((o) => (
                  <li key={o.lugar + o.tipo}>
                    <span>
                      <b>{o.lugar}</b>
                      <small>{o.tipo}</small>
                    </span>
                    <span>{kilos(o.kg)}</span>
                  </li>
                ))}
              </ul>
            </section>
            <section className="com-card cen-stack">
              <h2>Su recorrido</h2>
              <ol className="cen-track">
                {lot.eventos.map((e, i) => (
                  <li key={i}>
                    <b>{names[e.estado]}</b>
                    <span>
                      {e.lugar} · {e.actor}
                    </span>
                    <small className="cen-muted">{dateTime(e.fecha)}</small>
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
