import { dibujaElProcesador } from './ritmo'

// Qué tanto puede el equipo y la conexión de quien visita: de aquí sale el peso de las escenas 3D
export const quieto = window.matchMedia('(prefers-reduced-motion: reduce)').matches
const tactil = window.matchMedia('(hover: none)').matches

// Pocos núcleos o poca memoria (Safari y Firefox no dicen la memoria)
export const modesto = (navigator.hardwareConcurrency ?? 8) <= 4 || (navigator.deviceMemory ?? 8) <= 4
export const ligero = tactil || modesto

const red = () => navigator.connection ?? {}
export const ahorraDatos = () => Boolean(red().saveData)
// Con estas redes no se descarga ningún 3D: queda la foto de la escena
export const redMinima = () => ahorraDatos() || /2g/.test(red().effectiveType ?? '')
// Con estas sí, pero en su versión de menos peso
export const redLenta = () => redMinima() || red().effectiveType === '3g' || (red().downlink ?? 10) < 1.5

// «-ligero» en el nombre del modelo cuando conviene el de menos peso
export const version = () => (tactil || redLenta() ? '-ligero' : '')

// Hay tarjeta gráfica de verdad. Comprobarlo cuesta casi un segundo la primera vez: se recuerda
let hay3D = null
export function puede3D() {
  if (hay3D === null) {
    const prueba = document.createElement('canvas').getContext('webgl2', { failIfMajorPerformanceCaveat: true })
    hay3D = Boolean(prueba) && !dibujaElProcesador(prueba)
    prueba?.getExtension('WEBGL_lose_context')?.loseContext()
  }
  return hay3D
}

export const pausa = (ms) => new Promise((r) => setTimeout(r, ms))
export const desocupado = (timeout = 1500) =>
  new Promise((r) => (window.requestIdleCallback ? requestIdleCallback(r, { timeout }) : setTimeout(r, 300)))

// Las escenas se preparan cuando la pantalla termina de moverse, para no trabarla
export async function pantallaQuieta(el) {
  do await new Promise((r) => requestAnimationFrame(r))
  while (el.closest('.is-moving'))
}
