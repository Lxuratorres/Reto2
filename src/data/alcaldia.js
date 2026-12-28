import { initialData as admin, mapCenters } from './admin'

// Datos de ejemplo del panel de la Alcaldía. No son cifras reales.
// Las zonas y los reportes son los mismos del panel de administración.

export const reduction = (zone) => (zone.base ? Math.round((1 - zone.now / zone.base) * 100) : 0)

// Puntos del mapa para las zonas que tienen lugar en el dibujo: [x, y, nivel]
export const pointsOf = (zones) =>
  zones.filter((z) => mapCenters[z.name] && z.level).map((z) => [...mapCenters[z.name], z.level])

// Puntos del mapa: [x, y, nivel]
export const zonePoints = admin.zones.map((z) => [...mapCenters[z.name], z.level])

const { ok, rejected } = admin.reviewed.comunidad

export const initialData = {
  kg: 24860,
  paid: 18.4, // millones de pesos
  recyclers: { alone: 140, groups: 246 },
  daysToImprove: 18, // días que tarda una zona crítica en bajar de nivel
  goals: 24, // metas cumplidas por los grupos
  companies: 18,
  weeks: [
    ['Sem 1', 2050],
    ['Sem 2', 2300],
    ['Sem 3', 2190],
    ['Sem 4', 2620],
    ['Sem 5', 2780],
    ['Sem 6', 2960],
  ],
  // Parte del material que sale de cada lugar, en %
  origins: [
    ['Playa', 35],
    ['Caño', 27],
    ['Zona turística', 19],
    ['Hotel', 11],
    ['Comercio', 8],
  ],
  benefits: [
    ['Mercado', 64],
    ['Datos', 48],
    ['Ropa', 32],
    ['Wifi', 12],
  ],
  // Solo una muestra de las empresas vinculadas
  companyList: [
    { name: 'Transformadora Marea', type: 'Transformadora', zone: 'Toda Cartagena', role: 'Compra material', kg: 1420 },
    { name: 'Hotel Bahía Real', type: 'Hotel', zone: 'Bocagrande', role: 'Entrega material', kg: 940 },
    { name: 'Comercial La Marina', type: 'Comercio', zone: 'Centro', role: 'Entrega material', kg: 520 },
  ],
  zones: admin.zones,
  reports: { received: ok + rejected, valid: ok, invalid: rejected },
}
