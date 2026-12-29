// Avisos de toda la aplicación: qué se está haciendo ahora y cómo terminó cada acción.
// Cualquier parte puede llamar trabajando('Guardando…') y avisar({ text }); los dibuja components/Avisos.jsx.
let trabajos = []
let avisos = []
let foto = { trabajo: '', avisos }
let siguiente = 1
let boton = null
const oyentes = new Set()

const publicar = () => {
  foto = { trabajo: trabajos.at(-1)?.texto ?? '', avisos }
  oyentes.forEach((f) => f())
}

export const suscribir = (f) => {
  oyentes.add(f)
  return () => oyentes.delete(f)
}
export const estado = () => foto

// El último botón oprimido muestra la rueda mientras dura el trabajo
let ultimo = { nodo: null, hora: 0 }
document.addEventListener(
  'click',
  (e) => {
    const nodo = e.target instanceof Element && e.target.closest('button')
    if (nodo) ultimo = { nodo, hora: Date.now() }
  },
  true,
)

// Devuelve la función que marca el final
export function trabajando(texto) {
  const uno = { texto }
  if (!trabajos.length && Date.now() - ultimo.hora < 1500) {
    boton = ultimo.nodo
    boton?.setAttribute('data-cargando', '')
  }
  trabajos = [...trabajos, uno]
  publicar()
  return () => {
    if (!trabajos.includes(uno)) return
    trabajos = trabajos.filter((t) => t !== uno)
    if (!trabajos.length) {
      boton?.removeAttribute('data-cargando')
      boton = null
    }
    publicar()
  }
}

export function cerrarAviso(id) {
  avisos = avisos.filter((a) => a.id !== id)
  publicar()
}

// action: { label, run } agrega un botón, por ejemplo Deshacer
export function avisar({ text, error = false, action }) {
  const id = siguiente++
  avisos = [...avisos.filter((a) => a.text !== text), { id, text, error, action }].slice(-4)
  publicar()
  setTimeout(() => cerrarAviso(id), error || action ? 12000 : 7000)
}
