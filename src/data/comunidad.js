import { illustratedPoints } from './illustratedMap'
import { zoneCategories, zonePoints } from './mapPoints'

// Datos de ejemplo de la vista de comunidad. No son cifras reales.

export const levels = [
  { id: 1, label: 'Limpia', color: '#447a36', ink: '#fff', help: 'casi no hay residuos en el punto.' },
  { id: 2, label: 'Baja', color: '#7ab06a', ink: '#333331', help: 'se ven unos pocos residuos sueltos.' },
  { id: 3, label: 'Moderada', color: '#f3ca4a', ink: '#333331', help: 'varias bolsas o residuos regados, pero todavía se puede pasar.' },
  { id: 4, label: 'Alta', color: '#d98a3d', ink: '#333331', help: 'un montón grande que estorba el paso.' },
  { id: 5, label: 'Crítica', color: '#a8322d', ink: '#fff', help: 'basura acumulada que bloquea la vía, el caño o la playa.' },
]

export const wasteTypes = zoneCategories.filter((c) => c.id !== 'critico').map((c) => c.label)

export const statuses = {
  revision: { label: 'En revisión', filter: 'En revisión' },
  recoleccion: { label: 'En recolección', filter: 'En recolección' },
  limpio: { label: 'Limpio', filter: 'Limpios' },
  rechazado: { label: 'Rechazado', filter: 'Rechazados' },
}

// Zona de la persona que entra en la demo
export const myZone = {
  name: 'Caño Juan Angola',
  active: 14,
  critical: 3,
  neighbors: 38,
  average: '3,2',
  response: '2,4 días',
  cleaned: 30,
  total: 44,
}

// Puntos activos de la zona en el dibujo: [x, y, nivel]
export const myZonePoints = [
  [318, 58, 4], [296, 108, 2], [262, 152, 3], [232, 166, 5], [196, 182, 2],
  [146, 214, 3], [134, 256, 2], [128, 290, 2], [232, 208, 4], [262, 222, 5],
  [270, 250, 3], [262, 296, 2], [312, 262, 5], [356, 284, 3],
]

// "days": hace cuántos días se envió
export const exampleReports = [
  { id: 1, zone: 'Caño Juan Angola', level: 4, days: 2, status: 'recoleccion', waste: ['PET (botellas)', 'Bolsas y empaques'] },
  { id: 2, zone: 'Crespo', level: 3, days: 5, status: 'revision', waste: ['Icopor'] },
  { id: 3, zone: 'Manga', level: 2, days: 9, status: 'limpio', waste: ['PET (botellas)'] },
  { id: 4, zone: 'Olaya Herrera', level: 5, days: 12, status: 'recoleccion', waste: ['Bolsas y empaques', 'Plástico rígido'] },
  { id: 5, zone: 'El Bosque', level: 3, days: 18, status: 'limpio', waste: ['Plástico rígido'] },
  { id: 6, zone: 'La Boquilla', level: 4, days: 24, status: 'limpio', waste: ['Redes y cuerdas'] },
  { id: 7, zone: 'Caño Juan Angola', level: 3, days: 31, status: 'revision', waste: [] },
  { id: 8, zone: 'Getsemaní', level: 2, days: 36, status: 'limpio', waste: ['PET (botellas)'] },
  { id: 9, zone: 'Bocagrande', level: 2, days: 43, status: 'limpio', waste: ['Bolsas y empaques'] },
  { id: 10, zone: 'Crespo', level: 4, days: 50, status: 'limpio', waste: ['Icopor', 'PET (botellas)'] },
  { id: 11, zone: 'Pie de la Popa', level: 3, days: 58, status: 'revision', waste: ['Plástico rígido'] },
  { id: 12, zone: 'Caño Juan Angola', level: 5, days: 66, status: 'limpio', waste: ['Bolsas y empaques'] },
]

// Reportes verificados que piden para el próximo beneficio
export const benefitGoal = 10

export const benefits = [
  { img: '/premio-bici.webp', title: 'Una nueva ruta', desc: 'Bicicleta urbana' },
  { img: '/premio-mercado.webp', title: 'Un mercado para casa', desc: 'Productos frescos y locales' },
  { img: '/premio-huerto.webp', title: 'Un huerto en casa', desc: 'Jardinera de hierbas' },
]

export function summary(reports) {
  const count = (status) => reports.filter((r) => r.status === status).length
  const sent = reports.length
  const verified = count('recoleccion') + count('limpio')
  return {
    sent,
    verified,
    cleaned: count('limpio'),
    recent: reports.filter((r) => r.days <= 30).length,
    percent: sent ? Math.round((verified / sent) * 100) : 0,
  }
}

const mean = (list) => list.reduce((a, b) => a + b, 0) / list.length

// Centro de cada zona en el dibujo: { zona: [x, y] }
export const zoneCenters = { [myZone.name]: [247, 172] }
for (const zone of new Set(illustratedPoints.map((p) => p.zone))) {
  const inZone = illustratedPoints.filter((p) => p.zone === zone)
  zoneCenters[zone] = [mean(inZone.map((p) => p.x)), mean(inZone.map((p) => p.y))]
}

export const zoneNames = Object.keys(zoneCenters).sort((a, b) => a.localeCompare(b, 'es'))

// Ubicación aproximada del caño, que no está en los puntos del mapa
const gpsPoints = [...zonePoints.map(([lat, lng, , zone]) => [lat, lng, zone]), [10.437, -75.531, myZone.name]]

// Zona más cercana a unas coordenadas, o null si está a más de 3 km
export function nearestZone(lat, lng) {
  let best = { km: 3, zone: null }
  for (const [pLat, pLng, zone] of gpsPoints) {
    const km = Math.hypot((lat - pLat) * 111, (lng - pLng) * 109)
    if (km < best.km) best = { km, zone }
  }
  return best.zone
}
