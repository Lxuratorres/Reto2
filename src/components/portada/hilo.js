// El estudio 3D trabaja en su propio hilo: preparar luces y materiales no traba la página
import { crearEstudio } from './estudio'

let estudio = null
const acciones = {
  async abrir({ canvas, ...opciones }) {
    canvas.addEventListener('webglcontextlost', () => postMessage({ perdido: true }))
    estudio = await crearEstudio(canvas, { ...opciones, exigir: true, avisar: (viaje) => postMessage({ viaje }) })
    await estudio.preparar()
  },
  medir: (d) => estudio.medir(d),
  elegir: (i) => estudio.elegir(i),
  viajar: () => estudio.viajar(),
  mirar: (d) => estudio.mirar(d),
  pausar: () => estudio.pausar(),
  seguir: () => estudio.seguir(),
}

onmessage = async ({ data: { id, accion, datos } }) => {
  try {
    await acciones[accion](datos)
    postMessage({ id })
  } catch (e) {
    postMessage({ id, error: String(e?.message || e) })
  }
}
