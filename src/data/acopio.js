import { initialData as admin } from './admin'
import { levels } from './comunidad'
import { timeNow } from './formato'

// Datos de ejemplo del centro de acopio y los cambios que hace cada pantalla. No son cifras reales.

export const { prices } = admin
const zoneBonus = Number(prices.bonus)

// El origen define el grado: hoteles y comercios entregan limpio
export const origins = [
  { name: 'Playa', grade: 'B' },
  { name: 'Caño o canal', grade: 'B' },
  { name: 'Zona turística', grade: 'B' },
  { name: 'Hotel', grade: 'A' },
  { name: 'Comercio', grade: 'A' },
]

const originByType = { Playa: 'Playa', Caño: 'Caño o canal', Barrio: 'Zona turística', Muelle: 'Zona turística' }

// Comercios con material limpio listo para recoger
export const cleanPoints = [
  { name: 'Hotel Bahía Real', kg: 240, type: 'PET', grade: 'A', origin: 'Hotel' },
  { name: 'Comercial La Marina', kg: 180, type: 'HDPE', grade: 'A', origin: 'Comercio' },
]

export const zones = admin.zones

export const destinations = [
  ...zones.map((z) => ({
    name: z.name,
    level: z.level,
    origin: originByType[z.type],
    detail: `Nivel ${z.level}, ${levels[z.level - 1].label.toLowerCase()}`,
  })),
  ...cleanPoints.map((p) => ({ name: p.name, level: null, origin: p.origin, detail: `Punto limpio, ${p.kg} kg` })),
]

export const findDestination = (name) => destinations.find((d) => d.name === name)

// Kilos que necesita una persona para ganar cada beneficio
export const benefitGoals = { 'Mercado básico': 20, 'Kit de ropa': 25 }

export const challengeGoals = { 'Costa limpia': 1000, 'Cartagena circular': 1200 }

export const groupTypes = ['Asociación', 'Cuadrilla', 'Comunidad']

const people = [
  {
    code: 'ID-REC-089',
    name: 'María López',
    nick: 'La Mona',
    group: 'Las Palmeras',
    bag: { code: 'CTG-SAC-014', since: '7:10 a. m.', zone: 'Caño Juan Angola' },
    progress: { 'Mercado básico': 18, 'Kit de ropa': 12 },
    deliveries: [
      ['Ayer, 11:20 a. m.', 'PP', 4],
      ['8 dic', 'PET', 5],
      ['7 dic', 'HDPE', 2],
      ['6 dic', 'Mixto', 7],
    ],
  },
  {
    code: 'ID-REC-102',
    name: 'Carlos Pérez',
    nick: 'Carlitos',
    group: 'Guardianes del Mar',
    bag: null,
    progress: { 'Mercado básico': 9, 'Kit de ropa': 21 },
    deliveries: [
      ['10 dic', 'HDPE', 6],
      ['9 dic', 'PET', 3],
    ],
  },
  {
    code: 'ID-REC-114',
    name: 'Ana Martínez',
    nick: 'Anita',
    group: '',
    bag: null,
    progress: { 'Mercado básico': 4, 'Kit de ropa': 4 },
    deliveries: [['9 dic', 'PET', 4]],
  },
]

export const initialData = {
  people,
  groups: [
    { name: 'Las Palmeras', type: 'Asociación', members: 18, challenge: 'Costa limpia', kg: 640 },
    { name: 'Guardianes del Mar', type: 'Cuadrilla', members: 12, challenge: 'Costa limpia', kg: 820 },
    { name: 'Comunidad de La Boquilla', type: 'Comunidad', members: 24, challenge: '', kg: 0 },
  ],
  // Códigos impresos que todavía no tiene nadie
  freeBags: ['CTG-SAC-015', 'CTG-SAC-017', 'CTG-SAC-018'],
  freeCards: ['ID-REC-201', 'ID-REC-203', 'ID-REC-204'],
  // Lo que suman las personas que no están en la lista de ejemplo
  otherBags: 13,
  otherBenefits: 6,
  newPeople: 8,
  day: {
    paid: 742590,
    rejected: 21.3,
    attended: 38,
    minutes: 6,
    highZones: 301, // kilos que vienen de zonas de nivel 4 y 5
    types: { PET: 210, HDPE: 96, PP: 84, Mixto: 56, Flexible: 40 },
    origins: { Playa: 168, 'Caño o canal': 124, 'Zona turística': 86, Hotel: 64, Comercio: 44 },
  },
  stock: [
    { type: 'PET', grade: 'B', kg: 420 },
    { type: 'HDPE', grade: 'A', kg: 280 },
    { type: 'PP', grade: 'B', kg: 165 },
  ],
  orders: [
    { id: 1, company: 'Transformadora Marea', type: 'HDPE', grade: 'A', kg: 200, date: '2026-12-18' },
    { id: 2, company: 'Transformadora Marea', type: 'PET', grade: 'B', kg: 500, date: '2026-12-20' },
    { id: 3, company: 'Plásticos del Caribe', type: 'HDPE', grade: 'A', kg: 200, date: '2026-12-22' },
  ],
  lots: [
    { id: 24031, type: 'PET', grade: 'B', kg: 420, company: '' },
    { id: 24029, type: 'PET', grade: 'A', kg: 180, company: '' },
    { id: 24028, type: 'HDPE', grade: 'A', kg: 280, company: '' },
    { id: 24025, type: 'PP', grade: 'B', kg: 165, company: '' },
  ],
}

const round = (n) => Math.round(n * 10) / 10
export const total = (values) => round(Object.values(values).reduce((sum, n) => sum + n, 0))
export const initials = (name) =>
  name
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join('')

// Beneficios que la persona ya se ganó
export const readyBenefits = (person) =>
  Object.keys(benefitGoals).filter((name) => (person.progress[name] ?? 0) >= benefitGoals[name])

const editPerson = (data, code, change) => ({
  ...data,
  people: data.people.map((p) => (p.code === code ? { ...p, ...change(p) } : p)),
})

export const giveBag = (data, person, bag, zone) => ({
  ...editPerson(data, person.code, () => ({ bag: { code: bag, since: timeNow(), zone } })),
  freeBags: data.freeBags.filter((b) => b !== bag),
})

export const giveBenefit = (data, code, name) =>
  editPerson(data, code, (p) => ({
    progress: { ...p.progress, [name]: round(p.progress[name] - benefitGoals[name]) },
  }))

// Cuenta de un saco: líneas aceptadas, bono de zona y total
export function settle({ lines, grade }, zone) {
  const accepted = lines
    .filter((l) => l.ok)
    .map((l) => {
      const price = Number(prices[l.type][grade.toLowerCase()])
      return { ...l, price, subtotal: price * l.kg }
    })
  const kg = round(accepted.reduce((sum, l) => sum + l.kg, 0))
  const rejected = round(lines.reduce((sum, l) => sum + l.kg, 0) - kg)
  const high = findDestination(zone)?.level >= 4
  const bonus = high ? zoneBonus * kg : 0
  return { accepted, kg, rejected, high, bonus, zoneBonus, total: accepted.reduce((sum, l) => sum + l.subtotal, bonus) }
}

// Suma kilos a la lista que se lleva por tipo y grado
function addStock(stock, type, grade, kg) {
  const same = (s) => s.type === type && s.grade === grade
  return stock.some(same)
    ? stock.map((s) => (same(s) ? { ...s, kg: round(s.kg + kg) } : s))
    : [...stock, { type, grade, kg }]
}

export function receive(data, person, { grade, origin, benefits }, bill) {
  const { day } = data
  const types = { ...day.types }
  let { stock } = data
  for (const { type, kg } of bill.accepted) {
    types[type] = round(types[type] + kg)
    stock = addStock(stock, type, grade, kg)
  }
  const next = editPerson(data, person.code, (p) => ({
    bag: null,
    progress: Object.fromEntries(
      Object.keys(benefitGoals).map((name) => [name, round((p.progress[name] ?? 0) + bill.kg)]),
    ),
    deliveries: [...bill.accepted.map((l) => [`Hoy, ${timeNow()}`, l.type, l.kg]), ...p.deliveries],
  }))
  return benefits.reduce((d, name) => giveBenefit(d, person.code, name), {
    ...next,
    stock,
    freeBags: [...data.freeBags, person.bag.code],
    groups: data.groups.map((g) =>
      g.name === person.group && g.challenge ? { ...g, kg: round(g.kg + bill.kg) } : g,
    ),
    day: {
      ...day,
      types,
      origins: { ...day.origins, [origin]: round(day.origins[origin] + bill.kg) },
      paid: day.paid + bill.total,
      rejected: round(day.rejected + bill.rejected),
      attended: day.attended + 1,
      highZones: round(day.highZones + (bill.high ? bill.kg : 0)),
    },
  })
}

export const registerPerson = (data, person) => ({
  ...data,
  people: [...data.people, { nick: '', group: '', bag: null, progress: {}, deliveries: [], ...person }],
  freeCards: data.freeCards.filter((c) => c !== person.code),
  newPeople: data.newPeople + 1,
})

// Una persona está en un solo grupo. Con group vacío, sale del que tenía
export const changeGroup = (data, person, group) => ({
  ...editPerson(data, person.code, () => ({ group })),
  groups: data.groups.map((g) => ({
    ...g,
    members: g.members + (g.name === group ? 1 : 0) - (g.name === person.group ? 1 : 0),
  })),
})

export const joinChallenge = (data, group, challenge) => ({
  ...data,
  groups: data.groups.map((g) => (g.name === group ? { ...g, challenge, kg: 0 } : g)),
})

// Saca material del inventario y lo vuelve un lote. Con order queda reservado para esa empresa
export function makeLot(data, { type, grade, kg }, order) {
  const id = Math.max(...data.lots.map((l) => l.id)) + 1
  return {
    ...data,
    stock: addStock(data.stock, type, grade, -kg).filter((s) => s.kg > 0),
    lots: [{ id, type, grade, kg, company: order?.company ?? '' }, ...data.lots],
    orders: data.orders.filter((o) => o !== order),
  }
}
