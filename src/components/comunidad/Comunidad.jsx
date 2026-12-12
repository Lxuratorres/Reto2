import { useEffect, useState } from 'react'
import { exampleReports } from '../../data/comunidad'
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

const emptyDraft = { photo: '', zone: '', fromGps: false, level: 0, waste: [], reference: '' }

export default function Comunidad({ view }) {
  const current = menu.some((m) => m.id === view) ? view : 'reportar'
  // El reporte a medias y la lista viven aquí para no perderse al cambiar de pantalla
  const [draft, setDraft] = useState(emptyDraft)
  const [reports, setReports] = useState(exampleReports)
  const [justSent, setJustSent] = useState(false)

  useEffect(() => {
    // El aviso de enviado se quita al salir de Mis reportes
    if (current === 'reportes') return () => setJustSent(false)
  }, [current])

  const send = () => {
    // TODO: enviar el reporte al servidor cuando exista. Por ahora solo queda en memoria.
    const { photo, zone, level, waste, reference } = draft
    setReports([
      { id: Date.now(), photo, zone, level, waste, reference: reference.trim(), days: 0, status: 'revision' },
      ...reports,
    ])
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
      {current === 'reportar' && (
        <Reportar draft={draft} setDraft={setDraft} onSend={send} reports={reports} />
      )}
      {current === 'reportes' && <MisReportes reports={reports} justSent={justSent} />}
      {current === 'zona' && <MiZona />}
      {current === 'beneficios' && <Beneficios reports={reports} />}
    </Panel>
  )
}
