// Panel de la persona recicladora con cuenta propia.
import { api } from '../api'

export const loadReciclador = () => api('/reciclador/panel')
export const askCenter = (id) => api('/reciclador/solicitud', { method: 'POST', body: { acopio_id: id } })
export const cancelAsk = () => api('/reciclador/solicitud', { method: 'DELETE' })

// Ubicación del celular, o nada si no hay permiso o señal: el punto se guarda igual
const position = () =>
  new Promise((resolve) => {
    if (!navigator.geolocation) return resolve({})
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => resolve({ latitud: coords.latitude.toFixed(6), longitud: coords.longitude.toFixed(6) }),
      () => resolve({}),
      { enableHighAccuracy: true, timeout: 8000 },
    )
  })

export const markBag = async (estado) =>
  api('/reciclador/saco/rastreo', { method: 'POST', body: { estado, ...(await position()) } })
