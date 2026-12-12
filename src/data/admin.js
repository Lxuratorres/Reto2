import { zoneCenters } from './comunidad'

// Datos de ejemplo del panel de administración. No son cifras reales.

export const sources = { comunidad: 'Comunidad', dron: 'Dron' }

export const zoneTypes = ['Playa', 'Caño', 'Barrio', 'Muelle']

// Lugares que no están entre los puntos del mapa ilustrado: [x, y]
export const mapCenters = {
  ...zoneCenters,
  'Playa de Marbella': [200, 150],
  'Muelle de La Bodeguita': [172, 206],
}

export const rejectReasons = ['La foto no se ve bien', 'El lugar no coincide', 'Ya estaba reportado']

// kg: base es lo que había al empezar; now, lo que hay ahora. week: reportes validados en 7 días
const zones = [
  { name: 'Caño Juan Angola', type: 'Caño', level: 5, base: 820, now: 320, week: 3 },
  { name: 'Playa de Marbella', type: 'Playa', level: 4, base: 500, now: 150, week: 2 },
  { name: 'Bocagrande', type: 'Barrio', level: 3, base: 420, now: 190, week: 0 },
  { name: 'La Boquilla', type: 'Playa', level: 2, base: 360, now: 210, week: 4 },
  { name: 'Muelle de La Bodeguita', type: 'Muelle', level: 1, base: 210, now: 95, week: 0 },
]

const pending = [
  { id: 'REP-086', zone: 'Caño Juan Angola', level: 5, date: '12 dic, 8:20 a. m.', source: 'comunidad' },
  { id: 'REP-087', zone: 'Playa de Marbella', level: 4, date: '12 dic, 9:05 a. m.', source: 'dron', flight: 'DRN-029' },
]

// Reportes ya revisados por fuente
const reviewed = {
  comunidad: { ok: 80, rejected: 6 },
  dron: { ok: 12, rejected: 2 },
}

const flights = [
  { id: 'DRN-029', zone: 'Playa de Marbella', date: '12 dic, 9:05 a. m.', status: 'Pendiente' },
  { id: 'DRN-028', zone: 'Caño Juan Angola', date: '11 dic, 5:20 p. m.', status: 'Validada' },
]

export const codeTypes = {
  carnet: { label: 'Carnets de reciclador', short: 'Carnet', prefix: 'ID-REC' },
  saco: { label: 'Sacos de recolección', short: 'Saco', prefix: 'CTG-SAC' },
}

export const codeStatuses = ['Sin asignar', 'Asignado', 'Dañado']

const codes = [
  { type: 'carnet', number: 203, status: 'Sin asignar' },
  { type: 'carnet', number: 202, status: 'Asignado' },
  { type: 'carnet', number: 201, status: 'Sin asignar' },
  { type: 'saco', number: 16, status: 'Dañado' },
  { type: 'saco', number: 15, status: 'Sin asignar' },
]

export const codeName = ({ type, number }) => `${codeTypes[type].prefix}-${String(number).padStart(3, '0')}`

export const materials = ['PET', 'HDPE', 'PP', 'Mixto', 'Flexible']

// Pesos por kilo. bonus se suma en zonas de nivel 4 y 5
const prices = {
  PET: { a: '1530', b: '1530' },
  HDPE: { a: '1700', b: '1700' },
  PP: { a: '1530', b: '1530' },
  Mixto: { a: '1105', b: '1105' },
  Flexible: { a: '1105', b: '1105' },
  bonus: '200',
}

export const initialData = { lastReport: 87, zones, pending, reviewed, flights, codes, prices }

const now = () =>
  new Date()
    .toLocaleString('es-CO', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })
    .replace(' de ', ' ')

const nextNumber = (list) => Math.max(0, ...list) + 1

// Cambios: cada función recibe los datos y devuelve unos nuevos

export function reviewReport(data, id, ok) {
  const report = data.pending.find((r) => r.id === id)
  const key = ok ? 'ok' : 'rejected'
  const counts = data.reviewed[report.source]
  return {
    ...data,
    pending: data.pending.filter((r) => r.id !== id),
    reviewed: { ...data.reviewed, [report.source]: { ...counts, [key]: counts[key] + 1 } },
    flights: data.flights.map((f) =>
      f.id === report.flight ? { ...f, status: ok ? 'Validada' : 'Rechazada' } : f,
    ),
    zones: data.zones.map((z) =>
      ok && z.name === report.zone ? { ...z, level: report.level, week: z.week + 1 } : z,
    ),
  }
}

export function addFlight(data, { zone, level, photos }) {
  const report = data.lastReport + 1
  const flight = `DRN-${String(nextNumber(data.flights.map((f) => Number(f.id.slice(4))))).padStart(3, '0')}`
  const date = now()
  return {
    ...data,
    lastReport: report,
    flights: [{ id: flight, zone, date, status: 'Pendiente', photos: photos.length }, ...data.flights],
    pending: [
      ...data.pending,
      { id: `REP-${String(report).padStart(3, '0')}`, zone, level, date, source: 'dron', flight, photos },
    ],
  }
}

export const addZone = (data, { name, type, base }) => ({
  ...data,
  zones: [...data.zones, { name, type, level: null, base, now: base, week: 0 }],
})

export function nextCodes(data, type, quantity) {
  const first = nextNumber(data.codes.filter((c) => c.type === type).map((c) => c.number))
  return Array.from({ length: quantity }, (_, i) => ({ type, number: first + i, status: 'Sin asignar' }))
}
