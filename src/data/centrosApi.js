// Centros de aprovechamiento: inscripción, validación del admin y ficha pública.
import { api } from '../api'

export const centerStatus = {
  pendiente: ['En revisión', 'com-status--recoleccion'],
  aprobado: ['Aprobado', 'com-status--limpio'],
  rechazado: ['Rechazado', 'com-status--rechazado'],
}

export function registerCenter(form) {
  // El formulario ya lleva los nombres que espera el servidor; se quitan los archivos opcionales vacíos
  const body = new FormData()
  for (const [key, value] of new FormData(form)) {
    if (value instanceof File ? value.size : value !== '') body.append(key, value)
  }
  body.set('acepta_terminos', form.elements.acepta_terminos.checked)
  return api('/centros/inscripcion', { method: 'POST', body })
}

export const loadCenters = () => api('/admin/centros')
export const decideCenter = (center, aprobar, motivo = null) =>
  api(`/admin/centros/${center.id}/decision`, { method: 'POST', body: { aprobar, motivo } })

export function sendDocument(type, file) {
  const body = new FormData()
  body.append('tipo', type)
  body.append('archivo', file)
  return api('/acopio/centro/documentos', { method: 'POST', body })
}
export const askReview = () => api('/acopio/centro/revision', { method: 'POST' })
