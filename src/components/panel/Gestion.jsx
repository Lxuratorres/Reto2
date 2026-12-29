import { useEffect, useRef, useState } from 'react'
import { avisar, trabajando } from '../../utils/avisos'
import { Cargando } from '../Avisos'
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

  if (error) {
    return (
      <p className="com-error" role="alert" style={{ padding: 24 }}>
        No pudimos cargar el panel: {error}
      </p>
    )
  }
  if (!data) return <Cargando>Cargando el panel…</Cargando>
  return children(data)
}

// reload: si llega, los cambios se guardan en el servidor con run(acción, aviso) y luego se vuelven a traer los datos.
export default function Gestion({ base, role, screens, initialData, view, reload, shift = true, news }) {
  const current = Object.hasOwn(screens, view ?? '') ? view : Object.keys(screens)[0]
  const { label, title = label, text, Screen } = screens[current]
  const [data, setData] = useState(initialData)
  const [drafts, setDrafts] = useState({})
  const [busy, setBusy] = useState(false)
  // Sube con cada cambio: una actualización automática que venía en camino no pisa datos más nuevos
  const version = useRef(0)
  const latest = useRef({ data, busy })
  useEffect(() => {
    latest.current = { data, busy }
  })

  const save = (next, message, canUndo) => {
    const before = data
    version.current++
    setData(next)
    avisar({ text: message, action: canUndo && { label: 'Deshacer', run: () => setData(before) } })
  }

  // Cambio que se guarda en el servidor. Mientras dura, el botón gira y sale un aviso de lo que se está haciendo.
  // Devuelve true si salió bien, para que la pantalla limpie su formulario.
  // message puede ser una función que recibe la respuesta del servidor.
  const run = async (action, message) => {
    if (busy) return false
    setBusy(true)
    version.current++
    const listo = trabajando('Actualizando el panel…')
    try {
      const result = await action()
      // Ya quedó guardado: si falla solo la actualización, no se dice que falló la acción
      const fresh = reload && (await reload().catch(() => null))
      if (fresh) setData(fresh)
      avisar({ text: typeof message === 'function' ? message(result) : message })
      if (reload && !fresh) avisar({ text: 'Se guardó, pero no pudimos actualizar la pantalla. Recarga la página.', error: true })
      return true
    } catch (error) {
      avisar({ text: error.message, error: true })
      return false
    } finally {
      listo()
      setBusy(false)
    }
  }

  // news(antes, ahora): avisos de lo que hizo la otra persona. Se revisa cada 20 segundos con la página a la vista
  useEffect(() => {
    if (!news || !reload) return
    const timer = setInterval(async () => {
      if (document.hidden || latest.current.busy) return
      const start = version.current
      const fresh = await reload().catch(() => null)
      if (!fresh || start !== version.current) return
      news(latest.current.data, fresh).forEach((text) => avisar({ text }))
      setData(fresh)
    }, 20000)
    return () => clearInterval(timer)
  }, [news, reload])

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

      <div aria-busy={busy} style={busy ? { opacity: 0.8, pointerEvents: 'none' } : undefined}>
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
