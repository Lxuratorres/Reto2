import { useEffect, useState } from 'react'
import { loadMyReports, sendReport } from '../../data/territorioApi'
import Panel from '../panel/Panel'
import Beneficios from './Beneficios'
import MisReportes from './MisReportes'
import MiZona from './MiZona'
import Reportar from './Reportar'

const menu = [
  { id: 'reportar', label: 'Reportar', icon: 'camera' },
  { id: 'reportes', label: 'Mis reportes', icon: 'list' },
  { id: 'zona', label: 'Mi zona', icon: 'map' },
  { id: 'beneficios', label: 'Beneficios', icon: 'gift' },
]

// file: la foto tal cual para subirla; photo: su vista previa
const emptyDraft = { photo: '', file: null, zone: '', fromGps: false, level: 0, waste: [], reference: '' }

export default function Comunidad({ view }) {
  const current = menu.some((m) => m.id === view) ? view : 'reportar'
  // El reporte a medias y la lista viven aquí para no perderse al cambiar de pantalla
  const [draft, setDraft] = useState(emptyDraft)
  const [reports, setReports] = useState([])
  const [loadError, setLoadError] = useState('')
  const [justSent, setJustSent] = useState(false)

  useEffect(() => {
    loadMyReports()
      .then(setReports)
      .catch((error) => setLoadError(error.message))
  }, [])

  useEffect(() => {
    // El aviso de enviado se quita al salir de Mis reportes
    if (current === 'reportes') return () => setJustSent(false)
  }, [current])

  // Lanza el error para que Reportar lo muestre junto al botón
  const send = async () => {
    const report = await sendReport(draft)
    if (draft.photo) URL.revokeObjectURL(draft.photo)
    setReports((list) => [report, ...list])
    setDraft(emptyDraft)
    setJustSent(true)
    window.location.hash = 'comunidad/reportes'
  }

  return (
    <Panel
      base="comunidad"
      role="Comunidad"
      menu={menu}
      current={current}
      shortcut={current === 'reportar' ? { ...menu[2], label: 'Mapa' } : menu[0]}
    >
      {loadError && (
        <p className="com-error" role="alert">
          No pudimos traer tus reportes: {loadError}
        </p>
      )}
      {current === 'reportar' && (
        <Reportar draft={draft} setDraft={setDraft} onSend={send} reports={reports} />
      )}
      {current === 'reportes' && <MisReportes reports={reports} justSent={justSent} />}
      {current === 'zona' && <MiZona />}
      {current === 'beneficios' && <Beneficios reports={reports} />}
    </Panel>
  )
}
