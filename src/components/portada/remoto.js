// Lado de la página: crea el lienzo, se lo entrega al hilo del 3D y le pasa órdenes
export async function abrirRemoto({ alPerder, alCambiarEtapa, senal, ...opciones }) {
  const canvas = document.createElement('canvas')
  if (!canvas.transferControlToOffscreen) throw new Error('este navegador no dibuja 3D en un hilo aparte')
  const hilo = new Worker(new URL('./hilo.js', import.meta.url), { type: 'module' })
  const espera = new Map()
  let n = 0
  const cerrar = (error) => {
    hilo.terminate()
    for (const [, no] of espera.values()) no(error)
    espera.clear()
  }
  hilo.onmessage = ({ data }) => {
    if (data.perdido) {
      cerrar(new Error('se perdió la tarjeta gráfica'))
      return alPerder(canvas)
    }
    if (data.viaje) return alCambiarEtapa(data.viaje)
    const [si, no] = espera.get(data.id) ?? []
    espera.delete(data.id)
    if (data.error) no?.(new Error(data.error))
    else si?.()
  }
  hilo.onerror = (e) => cerrar(new Error(e.message || 'falló el hilo del 3D'))
  const pedir = (accion, datos, pasar = []) =>
    new Promise((si, no) => {
      espera.set(++n, [si, no])
      hilo.postMessage({ id: n, accion, datos }, pasar)
    })
  senal?.addEventListener('abort', () => cerrar(new Error('se salió de la portada')))
  const fuera = canvas.transferControlToOffscreen()
  try {
    await pedir('abrir', { canvas: fuera, ...opciones }, [fuera])
  } catch (e) {
    cerrar(e)
    throw e
  }
  const suelta = (accion, datos) => void pedir(accion, datos).catch(() => {})
  return {
    canvas,
    firma: '',
    medir: (d) => pedir('medir', d),
    elegir: (i) => suelta('elegir', i),
    mirar: (x, y) => suelta('mirar', { x, y }),
    viajar: () => suelta('viajar'),
    pausar: () => suelta('pausar'),
    seguir: () => suelta('seguir'),
  }
}
