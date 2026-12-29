import { useSyncExternalStore } from 'react'
import { cerrarAviso, estado, suscribir } from '../utils/avisos'
import Icon from './panel/Icon'
import './Avisos.css'

export function Cargando({ children = 'Cargando…' }) {
  return (
    <p className="cargando" role="status">
      <i aria-hidden="true" /> {children}
    </p>
  )
}

export default function Avisos() {
  const { trabajo, avisos } = useSyncExternalStore(suscribir, estado)
  return (
    <div className="avisos">
      <div role="status">
        {trabajo && (
          <p className="aviso aviso--trabajo">
            <i aria-hidden="true" /> {trabajo}
          </p>
        )}
      </div>
      <div aria-live="polite">
        {avisos.map((a) => (
          <p key={a.id} className={`aviso ${a.error ? 'aviso--error' : 'aviso--listo'}`} role={a.error ? 'alert' : undefined}>
            <Icon name={a.error ? 'close' : 'check'} size={18} />
            <span>{a.text}</span>
            {a.action && (
              <button
                type="button"
                onClick={() => {
                  a.action.run()
                  cerrarAviso(a.id)
                }}
              >
                {a.action.label}
              </button>
            )}
            <button type="button" aria-label="Cerrar aviso" onClick={() => cerrarAviso(a.id)}>
              <Icon name="close" size={14} />
            </button>
          </p>
        ))}
      </div>
    </div>
  )
}
