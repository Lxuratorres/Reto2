import { useEffect, useState } from 'react'
import Icon from './Icon'
import Panel from './Panel'
import { Title } from './Piezas'
import './Gestion.css'

function currentShift() {
  const hour = new Date().getHours()
  if (hour >= 6 && hour < 14) return 'Turno mañana'
  return hour >= 14 && hour < 22 ? 'Turno tarde' : 'Turno noche'
}

// Base de los paneles de gestión (todos los roles menos comunidad).
// screens: { id: { label, short, title, icon, text, Screen, count(data) } }; la primera es la de entrada.
// Cada pantalla recibe data, save(datos, aviso, sePuedeDeshacer) y un borrador que no se pierde al cambiar de pantalla.
// openScreen(id, borrador) abre otra pantalla con algo ya lleno.
export default function Gestion({ base, role, screens, initialData, view }) {
  const current = Object.hasOwn(screens, view ?? '') ? view : Object.keys(screens)[0]
  const { label, title = label, text, Screen } = screens[current]
  // TODO: traer y guardar los datos en el servidor cuando exista. Por ahora viven en memoria.
  const [data, setData] = useState(initialData)
  const [drafts, setDrafts] = useState({})
  // Aviso del último cambio; before guarda los datos anteriores para poder deshacer
  const [notice, setNotice] = useState(null)

  useEffect(() => () => setNotice(null), [current])

  const save = (next, message, canUndo) => {
    setNotice({ message, before: canUndo ? data : null })
    setData(next)
  }

  const undo = () => {
    setData(notice.before)
    setNotice(null)
  }

  const openScreen = (id, draft) => {
    setDrafts((all) => ({ ...all, [id]: draft }))
    window.location.hash = `${base}/${id}`
  }

  const menu = Object.entries(screens).map(([id, s]) => ({
    id,
    label: s.label,
    short: s.short,
    icon: s.icon,
    count: s.count?.(data),
  }))

  return (
    <Panel base={base} role={role} menu={menu} current={current} className="com--gestion">
      <div className="ges-head">
        <Title text={text}>{title}</Title>
        <span className="ges-shift">{currentShift()}</span>
      </div>

      <div className="ges-notice" role="status">
        {notice && (
          <p className="com-sent">
            <Icon name="check" size={18} />
            {notice.message}
            {notice.before && (
              <button type="button" className="com-link" onClick={undo}>
                Deshacer
              </button>
            )}
          </p>
        )}
      </div>

      <Screen
        data={data}
        save={save}
        draft={drafts[current]}
        setDraft={(draft) => setDrafts((all) => ({ ...all, [current]: draft }))}
        openScreen={openScreen}
      />
    </Panel>
  )
}
