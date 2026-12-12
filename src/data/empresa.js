import { initialData as admin } from './admin'

// Datos de ejemplo del panel de empresa aliada. No son cifras reales.

export const allZones = 'Todas las zonas'
export const zoneOptions = [allZones, ...admin.zones.map((z) => z.name)]

export const benefitTypes = ['Alimentación', 'Ropa', 'Datos móviles', 'Salud']

// used: cupos ya entregados
const benefits = [
  { id: 1, type: 'Alimentación', name: 'Mercado básico familiar', kg: 20, slots: 45, used: 32, zone: allZones, until: '2026-12-31' },
  { id: 2, type: 'Ropa', name: 'Dotación de trabajo', kg: 30, slots: 30, used: 18, zone: 'Caño Juan Angola', until: '2027-01-15' },
  { id: 3, type: 'Datos móviles', name: 'Paquete de 5 GB', kg: 10, slots: 55, used: 42, zone: allZones, until: '2026-12-31' },
  { id: 4, type: 'Salud', name: 'Jornada de salud', kg: 15, slots: 45, used: 34, zone: 'La Boquilla', until: '2027-01-30' },
]

// Kilos recuperados en los últimos 7 días, por día y por zona patrocinada. Las dos listas suman lo mismo.
const week = [
  ['dom', 190],
  ['lun', 289],
  ['mar', 249],
  ['mié', 381],
  ['jue', 341],
  ['vie', 472],
  ['sáb', 558],
]

const zones = [
  ['Caño Juan Angola', 912],
  ['La Boquilla', 598],
  ['Bocagrande', 542],
  ['Playa de Marbella', 428],
]

export const ownAddress = 'Hotel Bahía Real, Bocagrande'

// kg es aproximado hasta que se recoge; ahí pasa a ser el peso verificado
const pickups = [
  { id: 3, place: 'Hotel Bahía Real', types: ['PET', 'HDPE'], kg: null, bags: 12, hours: 'Lun a vie, 9 a. m. a 3 p. m.', status: 'Publicado' },
  { id: 2, place: 'Comercial La Marina', types: ['Mixto'], kg: 180, bags: null, hours: 'Mar y jue, 2 a 5 p. m.', status: 'Asignado' },
  { id: 1, place: 'Hotel Bahía Real', types: ['PET'], kg: 92, bags: null, hours: 'Lun a vie, 9 a. m. a 3 p. m.', status: 'Recogido' },
]

// Grupos que se pueden invitar a un reto, con su número de participantes
export const groups = {
  'Las Palmeras': 18,
  'Guardianes del Mar': 12,
  'Comunidad de La Boquilla': 24,
  'Manga Verde': 15,
  'Vecinos de Crespo': 20,
  'Amigos del Caño': 9,
  'Olaya Recicla': 22,
  'Jóvenes de Getsemaní': 14,
}

export const sponsors = ['Comercial La Marina', 'Plásticos del Caribe']

const challenges = [
  {
    id: 1,
    name: 'Costa limpia',
    goal: 1000,
    start: '2026-12-01',
    end: '2026-12-31',
    zone: allZones,
    prize: 'Mercado básico familiar',
    perPerson: true,
    sponsors: ['Plásticos del Caribe'],
    groups: [
      { name: 'Guardianes del Mar', kg: 820 },
      { name: 'Las Palmeras', kg: 640 },
      { name: 'Comunidad de La Boquilla', kg: 0 },
    ],
  },
  {
    id: 2,
    name: 'Barrios sin plástico',
    goal: 500,
    start: '2026-12-05',
    end: '2027-01-20',
    zone: allZones,
    prize: 'Punto de wifi comunitario',
    perPerson: false,
    sponsors: [],
    groups: [
      { name: 'Vecinos de Crespo', kg: 310 },
      { name: 'Olaya Recicla', kg: 265 },
      { name: 'Manga Verde', kg: 180 },
      { name: 'Jóvenes de Getsemaní', kg: 95 },
      { name: 'Amigos del Caño', kg: 40 },
    ],
  },
]

export const initialData = {
  benefits,
  week,
  zones,
  pickups,
  challenges,
  gradeA: 940, // kilos de la semana en Grado A
  reduction: 38, // % menos de basura en las zonas patrocinadas
  goals: 8, // metas cumplidas por los grupos desde que empezó la alianza
}

export const kilos = (n) => `${n.toLocaleString('es-CO')} kg`

// Fecha de hoy como la usan los campos de fecha: 2026-12-31
export const today = () => new Date().toLocaleDateString('en-CA')

export const shortDate = (date) =>
  new Date(`${date}T00:00`)
    .toLocaleDateString('es-CO', { day: 'numeric', month: 'short', year: 'numeric' })
    .replaceAll(' de ', ' ')
