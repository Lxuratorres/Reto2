// Conexión con el backend de Heroica Verde.
// La dirección sale de .env.local (VITE_API_URL). Ejemplo:
//   VITE_API_URL=https://xxxxx-8000.use2.devtunnels.ms
import { endSession, getToken } from './components/panel/session'
import { trabajando } from './utils/avisos'

// En Render llega VITE_API_HOST (solo el dominio del backend); en local, VITE_API_URL
const { VITE_API_URL, VITE_API_HOST } = import.meta.env
export const API_URL = (VITE_API_URL || (VITE_API_HOST ? `https://${VITE_API_HOST}` : 'http://localhost:8000')).replace(
  /\/$/,
  '',
)

// Error con el mensaje listo para mostrar en pantalla
export class ApiError extends Error {
  constructor(status, message) {
    super(message)
    this.status = status
  }
}

// El backend responde { detail: "mensaje" } o, si faltan campos, { detail: [{ msg }] }
function readMessage(body) {
  if (typeof body?.detail === 'string') return body.detail
  if (Array.isArray(body?.detail) && body.detail[0]?.msg) return body.detail[0].msg.replace(/^Value error, /, '')
  return 'No pudimos completar la solicitud. Intenta de nuevo.'
}

// Uso: await api('/auth/login', { method: 'POST', body: { usuario, password } })
// Si body es FormData (fotos), se envía tal cual.
// Qué se le dice a la persona mientras se guarda cada cosa
const haciendo = [
  [/^\/auth\/login/, 'Entrando…'],
  [/^\/auth\/registro|^\/centros\/inscripcion/, 'Creando la cuenta…'],
  [/sacos\/entregar/, 'Entregando el saco…'],
  [/acopio\/entregas/, 'Registrando el pago…'],
  [/acopio\/recicladores$/, 'Registrando al reciclador…'],
  [/solicitudes\/.*aceptar/, 'Aceptando la solicitud…'],
  [/solicitudes\/.*rechazar/, 'Rechazando la solicitud…'],
  [/\/tag$/, 'Vinculando el tag…'],
  [/acopio\/destinos/, 'Agregando el destino…'],
  [/acopio\/precios$/, 'Guardando los precios…'],
  [/acopio\/zonas/, 'Guardando la zona…'],
  [/beneficios\/[^/]+$/, 'Entregando el beneficio…'],
  [/\/codigos$/, 'Creando los códigos…'],
  [/certificado$|documentos$/, 'Subiendo el archivo…'],
  [/acopio\/lotes$/, 'Guardando el producto…'],
  [/despachar$/, 'Despachando el lote…'],
  [/rastreo$/, 'Marcando el recorrido…'],
  [/reciclador\/solicitud/, 'Enviando tu solicitud…'],
  [/decision$/, 'Guardando la decisión…'],
  [/^\/reportes$/, 'Enviando el reporte…'],
]
const etiqueta = (path) => haciendo.find(([ruta]) => ruta.test(path))?.[1] ?? 'Guardando…'

const ESPERA_MS = 90000 // 90 s: alcanza para subir fotos con señal lenta

export async function api(path, options = {}) {
  if ((options.method ?? 'GET') === 'GET' || path === '/carey') return pedir(path, options)
  const listo = trabajando(etiqueta(path))
  try {
    return await pedir(path, options)
  } finally {
    listo()
  }
}

async function pedir(path, { method = 'GET', body } = {}) {
  const headers = { 'X-Tunnel-Skip-AntiPhishing-Page': 'true' } // evita la página de aviso del túnel de VS Code
  const token = getToken()
  if (token) headers.Authorization = `Bearer ${token}`
  const isForm = body instanceof FormData
  if (body && !isForm) headers['Content-Type'] = 'application/json'

  let response
  const control = new AbortController()
  const reloj = setTimeout(() => control.abort(), ESPERA_MS)
  try {
    response = await fetch(`${API_URL}/api/v1${path}`, {
      method,
      headers,
      body: body ? (isForm ? body : JSON.stringify(body)) : undefined,
      signal: control.signal,
    })
  } catch (error) {
    throw new ApiError(
      0,
      error.name === 'AbortError'
        ? 'El servidor tardó demasiado en responder. Revisa tu conexión e intenta de nuevo.'
        : 'No hay conexión con el servidor. Revisa tu internet e intenta de nuevo.',
    )
  } finally {
    clearTimeout(reloj)
  }

  const data = response.status === 204 ? null : await response.json().catch(() => null)
  // Sesión vencida o cerrada desde otro lado: se limpia y se vuelve al login
  if (response.status === 401 && token) {
    endSession()
    window.location.hash = 'login'
  }
  if (!response.ok) throw new ApiError(response.status, readMessage(data))
  return data
}

// Abre en otra pestaña un archivo privado (documento o certificado): necesita la sesión, por eso no es un enlace normal
export async function openFile(path) {
  const tab = window.open('', '_blank') // se abre antes de esperar; si no, el navegador la bloquea
  try {
    const response = await fetch(`${API_URL}/api/v1${path}`, {
      headers: { Authorization: `Bearer ${getToken()}`, 'X-Tunnel-Skip-AntiPhishing-Page': 'true' },
    })
    if (!response.ok) throw new ApiError(response.status, readMessage(await response.json().catch(() => null)))
    const url = URL.createObjectURL(await response.blob())
    if (tab) tab.location.href = url
    else window.location.href = url
    setTimeout(() => URL.revokeObjectURL(url), 600000)
  } catch (error) {
    tab?.close()
    throw error instanceof ApiError ? error : new ApiError(0, 'No pudimos abrir el archivo. Intenta de nuevo.')
  }
}

// Las fotos guardadas en el backend llegan como /archivos/...; aquí se vuelven dirección completa
export const fileUrl = (path) => (path && path.startsWith('/') ? `${API_URL}${path}` : path)

// Las pantallas guardan la vista previa de una foto (blob:...); aquí se vuelve el archivo para subirlo
export async function photoFile(url, name = 'foto.jpg') {
  if (!url) return null
  const blob = await (await fetch(url)).blob()
  return new File([blob], name, { type: blob.type || 'image/jpeg' })
}
