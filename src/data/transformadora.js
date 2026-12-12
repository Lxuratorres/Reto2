import { initialData as acopio } from './acopio'
import { today } from './formato'

// Datos de ejemplo de la empresa transformadora y los cambios que hace cada pantalla. No son cifras reales.

// Camino de un pedido, en orden
export const states = [
  { id: 'enviado', name: 'Enviado', text: 'El acopio ya tiene tu solicitud' },
  { id: 'preparacion', name: 'En preparación', text: 'El acopio está reuniendo el material' },
  { id: 'reservado', name: 'Reservado', text: 'Hay un lote apartado para ti' },
  { id: 'vendido', name: 'Vendido', text: 'Va para tu planta. Confirma cuando llegue' },
  { id: 'entregado', name: 'Entregado', text: 'Pesado y aceptado en tu planta' },
]

export const stateIndex = (order) => states.findIndex((s) => s.id === order.state)

// Para qué sirve cada grado
export const gradeUses = { A: 'Envases o pellet', B: 'Madera plástica o construcción' }
export const gradeNotes = { A: 'Limpio, de hoteles y comercios', B: 'De playas, caños y zonas turísticas' }

// De dónde sale el material: lugar y tipo de origen
const placeTypes = {
  'Playa de Marbella': 'Playa',
  'Caño Juan Angola': 'Caño',
  'Hotel Bahía Real': 'Hotel',
  'Comercial La Marina': 'Comercio',
}
const coast = ['Playa', 'Caño']

const lotPlaces = {
  24031: 'Caño Juan Angola',
  24029: 'Comercial La Marina',
  24028: 'Hotel Bahía Real',
  24025: 'Playa de Marbella',
}

// place: lugar de origen, se conoce cuando hay un lote apartado.
// received y accepted: kilos que llegaron y que sirvieron
const orders = [
  [2041, 'PET', 'B', 500, 'preparacion', '2026-12-20'],
  [2040, 'PP', 'B', 150, 'enviado', '2026-12-28'],
  [2039, 'PET', 'A', 120, 'enviado', '2026-12-30'],
  [2038, 'HDPE', 'A', 200, 'enviado', '2026-12-22'],
  [2037, 'Mixto', 'B', 90, 'preparacion', '2026-12-23'],
  [2036, 'HDPE', 'B', 130, 'preparacion', '2026-12-21'],
  [2035, 'PP', 'B', 110, 'reservado', '2026-12-24', 'Playa de Marbella'],
  [2034, 'PET', 'A', 160, 'preparacion', '2026-12-19'],
  [2032, 'HDPE', 'A', 200, 'reservado', '2026-12-18', 'Hotel Bahía Real'],
  [2031, 'PET', 'B', 240, 'vendido', '2026-12-17', 'Caño Juan Angola'],
  [2030, 'PET', 'B', 420, 'entregado', '2026-12-11', 'Caño Juan Angola', 412, 403],
  [2029, 'PP', 'B', 180, 'vendido', '2026-12-16', 'Playa de Marbella'],
  [2028, 'PET', 'B', 455, 'entregado', '2026-12-09', 'Playa de Marbella', 446, 437],
  [2027, 'HDPE', 'A', 260, 'entregado', '2026-12-08', 'Hotel Bahía Real', 256, 253],
  [2026, 'PP', 'B', 165, 'entregado', '2026-12-10', 'Playa de Marbella', 162, 160],
  [2025, 'PET', 'A', 120, 'entregado', '2026-12-05', 'Comercial La Marina', 118, 116],
].map(([id, type, grade, kg, state, date, place = '', received = 0, accepted = 0]) => ({
  id, type, grade, kg, state, date, place, received, accepted,
}))

export const initialData = {
  // Los mismos lotes que publica el centro de acopio
  lots: acopio.lots.map((l) => ({ ...l, place: lotPlaces[l.id] })),
  orders,
  // Meses anteriores. El actual se suma con los pedidos entregados
  months: [
    ['Jul', 820],
    ['Ago', 1040],
    ['Sep', 880],
    ['Oct', 1350],
    ['Nov', 1240],
  ],
  deliveries: { total: 50, onTime: 47, days: 5 }, // entregas desde que empezó a comprar
}

const sum = (list, key) => list.reduce((total, item) => total + item[key], 0)

export function summary({ orders, months, deliveries }) {
  const delivered = orders.filter((o) => o.state === 'entregado')
  const kg = sum(delivered, 'kg')
  const received = sum(delivered, 'received')
  const origins = {}
  for (const o of delivered) origins[placeTypes[o.place]] = (origins[placeTypes[o.place]] ?? 0) + o.kg
  return {
    kg,
    active: orders.length - delivered.length,
    waiting: orders.filter((o) => o.state === 'vendido').length,
    accepted: (sum(delivered, 'accepted') / received) * 100,
    difference: (Math.abs(kg - received) / kg) * 100,
    coast: (coast.reduce((total, type) => total + (origins[type] ?? 0), 0) / kg) * 100,
    origins: Object.entries(origins).sort((a, b) => b[1] - a[1]),
    states: states.map((s) => [s.name, orders.filter((o) => o.state === s.id).length]),
    months: [...months, ['Dic', kg]],
    onTime: (deliveries.onTime / deliveries.total) * 100,
  }
}

const addOrder = (data, order) => {
  const id = Math.max(...data.orders.map((o) => o.id)) + 1
  return { ...data, orders: [{ id, place: '', received: 0, accepted: 0, ...order }, ...data.orders] }
}

export const askFor = (data, order) => addOrder(data, { ...order, state: 'enviado' })

// Reservar aparta el lote completo y crea el pedido. La fecha se acuerda después con el acopio
export const reserveLot = (data, { id, type, grade, kg, place }) => ({
  ...addOrder(data, { type, grade, kg, place, lot: id, state: 'reservado', date: '' }),
  lots: data.lots.filter((l) => l.id !== id),
})

export function confirmArrival(data, order, received, accepted) {
  const { deliveries } = data
  return {
    ...data,
    orders: data.orders.map((o) => (o === order ? { ...o, state: 'entregado', received, accepted } : o)),
    deliveries: {
      ...deliveries,
      total: deliveries.total + 1,
      onTime: deliveries.onTime + (today() <= order.date ? 1 : 0),
    },
  }
}
