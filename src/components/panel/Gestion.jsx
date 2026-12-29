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
// Trae los datos del panel desde el servidor antes de mostrarlo.
// load: función que devuelve los datos; children(data, reload) dibuja el panel.
export function Remoto({ load, children }) {
  const [data, setData] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    load()
      .then(setData)
      .catch((e) => setError(e.message))
  }, [load])

  if (!data) {
    return (
      <p className={error ? 'com-error' : 'com-help'} role="status" style={{ padding: 24 }}>
        {error ? `No pudimos cargar el panel: ${error}` : 'Cargando el panel…'}
      </p>
    )
  }
  return children(data)
}

// reload: si llega, los cambios se guardan en el servidor con run(acción, aviso) y luego se vuelven a traer los datos.
export default function Gestion({ base, role, screens, initialData, view, reload, shift = true }) {
  const current = Object.hasOwn(screens, view ?? '') ? view : Object.keys(screens)[0]
  const { label, title = label, text, Screen } = screens[current]
  const [data, setData] = useState(initialData)
  const [drafts, setDrafts] = useState({})
  // Aviso del último cambio; before guarda los datos anteriores para poder deshacer
  const [notice, setNotice] = useState(null)

  useEffect(() => () => setNotice(null), [current])

  const save = (next, message, canUndo) => {
    setNotice({ message, before: canUndo ? data : null })
    setData(next)
  }

  // Cambio que se guarda en el servidor. Devuelve true si salió bien, para que la pantalla limpie su formulario.
  // message puede ser una función que recibe la respuesta del servidor.
  const [busy, setBusy] = useState(false)
  const run = async (action, message) => {
    if (busy) return false
    setBusy(true)
    try {
      const result = await action()
      if (reload) setData(await reload())
      setNotice({ message: typeof message === 'function' ? message(result) : message })
      return true
    } catch (error) {
      setNotice({ message: error.message, error: true })
      return false
    } finally {
      setBusy(false)
    }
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
        {shift && <span className="ges-shift">{currentShift()}</span>}
      </div>

      <div className="ges-notice" role="status">
        {notice && (
          <p className={notice.error ? 'com-error' : 'com-sent'}>
            {!notice.error && <Icon name="check" size={18} />}
            {notice.message}
            {notice.before && (
              <button type="button" className="com-link" onClick={undo}>
                Deshacer
              </button>
            )}
          </p>
        )}
      </div>

      <div aria-busy={busy} style={busy ? { opacity: 0.6, pointerEvents: 'none' } : undefined}>
      <Screen
        data={data}
        save={save}
        run={run}
        draft={drafts[current]}
        setDraft={(draft) => setDrafts((all) => ({ ...all, [current]: draft }))}
        openScreen={openScreen}
      />
      </div>
    </Panel>
  )
}
