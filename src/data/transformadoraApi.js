// Panel de la transformadora: lotes publicados, pedidos propios y sus cambios en el servidor.
import { api, fileUrl } from '../api'

const number = (code) => Number(code.match(/(\d+)$/)[1])
const stateFromApi = { en_preparacion: 'preparacion' }

export async function loadTransformadora() {
  const p = await api('/transformadora/panel')
  return {
    lots: p.lotes.map((l) => ({
      id: number(l.codigo),
      apiId: l.id,
      type: l.material,
      grade: l.grado,
      kg: l.kg,
      place: l.origen,
      name: l.nombre,
      form: l.presentacion,
      text: l.descripcion,
      photo: fileUrl(l.foto),
      price: l.precio_kg,
      certificate: l.certificado,
      center: l.acopio,
      centerCode: l.acopio_codigo,
    })),
    orders: p.pedidos.map((o) => ({
      id: number(o.codigo),
      apiId: o.id,
      type: o.material,
      grade: o.grado,
      kg: o.kg,
      state: stateFromApi[o.estado] ?? o.estado,
      date: o.fecha,
      place: o.origen ?? '',
      lot: o.lote ? number(o.lote) : null,
      certificate: o.certificado,
      received: o.kg_recibidos,
      accepted: o.kg_aceptados,
    })),
    months: p.meses,
    origins: p.origenes,
    coastKg: p.kg_costa,
    deliveries: { total: p.entregas.total, onTime: p.entregas.a_tiempo, days: p.entregas.dias },
  }
}

export const askOrder = ({ type, grade, kg, date }) =>
  api('/transformadora/pedidos', { method: 'POST', body: { material: type, grado: grade, kg, fecha: date } })

export const reserveLot = (lot) => api(`/transformadora/lotes/${lot.apiId}/reservar`, { method: 'POST' })

export const confirmArrival = (order, received, accepted) =>
  api(`/transformadora/pedidos/${order.apiId}/recibir`, {
    method: 'POST',
    body: { kg_recibidos: received, kg_aceptados: accepted },
  })
