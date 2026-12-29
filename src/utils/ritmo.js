// Mira cuánto tarda cada cuadro. Si el equipo no alcanza aplica las rebajas una por una;
// si ni con todas puede, se rinde (la escena se queda quieta o vuelve la foto).
export function vigilar({ rebajas, rendirse, limite = 0.027 }) {
  const pendientes = [...rebajas]
  let cuadros = []
  let suma = 0
  let larga = false
  return (dt) => {
    // Una pausa larga suelta es un cambio de pestaña; dos seguidas sí son lentitud
    const antes = larga
    larga = dt > 1.5
    if (larga && !antes) return
    cuadros.push(dt)
    suma += dt
    if (suma < 1.2 || (cuadros.length < 6 && suma < 4)) return
    // La mitad de los cuadros: un tirón suelto no cuenta
    const media = cuadros.sort((a, b) => a - b)[cuadros.length >> 1]
    cuadros = []
    suma = 0
    if (media < limite) return
    if (!pendientes.length) {
      if (media > 0.11) rendirse()
      return
    }
    // Si va muy mal no se prueba de a una
    if (media > 0.15) pendientes.splice(0).forEach((f) => f())
    else pendientes.shift()()
  }
}

// Sin tarjeta gráfica, el navegador dibuja el 3D con el procesador y todo se traba
export const SIN_TARJETA = 'sin tarjeta gráfica'
export function dibujaElProcesador(ctx) {
  const info = ctx.getExtension('WEBGL_debug_renderer_info')
  return /swiftshader|llvmpipe|softpipe|basic render/i.test(ctx.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : ctx.RENDERER) ?? '')
}
export function exigirTarjeta(renderer) {
  if (!dibujaElProcesador(renderer.getContext())) return
  renderer.dispose()
  renderer.forceContextLoss()
  throw new Error(SIN_TARJETA)
}
