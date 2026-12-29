// Google Analytics 4. Solo funciona si existe VITE_GA_ID y la persona acepta.
const ID = import.meta.env.VITE_GA_ID
const clave = 'heroica-medicion'
let lista = false
let ultima = null

const permiso = () => {
  try {
    return localStorage.getItem(clave)
  } catch {
    return 'no'
  }
}

export const faltaPreguntar = () => Boolean(ID) && permiso() === null

function encender() {
  if (lista || !ID) return
  lista = true
  window.dataLayer = window.dataLayer || []
  window.gtag = function gtag() {
    window.dataLayer.push(arguments)
  }
  window.gtag('js', new Date())
  // La dirección se envía limpia: sin códigos de lote ni nada de la sesión
  window.gtag('set', { page_location: location.origin + '/', page_referrer: document.referrer.split('?')[0] })
  window.gtag('config', ID, {
    send_page_view: false,
    allow_google_signals: false,
    allow_ad_personalization_signals: false,
  })
  const s = document.createElement('script')
  s.async = true
  s.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(ID)}`
  document.head.append(s)
}

export function responder(si) {
  try {
    localStorage.setItem(clave, si ? 'si' : 'no')
  } catch {
    // Sin almacenamiento, la respuesta vale solo para esta visita
  }
  if (!si) return
  encender()
  const s = ultima
  ultima = null
  if (s) contarVista(s)
}

export function contarVista(seccion) {
  if (!ID || seccion === ultima) return
  ultima = seccion
  if (!lista && permiso() === 'si') encender()
  if (!lista) return
  const page_location = `${location.origin}/${seccion === 'inicio' ? '' : seccion}`
  window.gtag('set', { page_location })
  window.gtag('event', 'page_view', { page_title: seccion, page_location })
}
