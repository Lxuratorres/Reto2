// Traduce entre el formato del backend y el que usan las pantallas de comunidad y admin.
import { api, fileUrl } from '../api'
import { wasteTypes } from './comunidad'

// Etiqueta del front <-> valor de la API, en el mismo orden de wasteTypes
const wasteValues = ['pet', 'rigido', 'empaques', 'icopor', 'redes']
const wasteLabel = Object.fromEntries(wasteValues.map((v, i) => [v, wasteTypes[i]]))
const wasteValue = Object.fromEntries(wasteValues.map((v, i) => [wasteTypes[i], v]))

const statusFromApi = { en_revision: 'revision', en_recoleccion: 'recoleccion', limpio: 'limpio', rechazado: 'rechazado' }

export const zoneTypeLabel = { playa: 'Playa', cano: 'Caño', canal: 'Canal', barrio: 'Barrio', muelle: 'Muelle', turistica: 'Turística' }
export const zoneTypeValue = Object.fromEntries(Object.entries(zoneTypeLabel).map(([v, l]) => [l, v]))

const flightStatus = { pendiente: 'Pendiente', validada: 'Validada', rechazada: 'Rechazada' }

const daysAgo = (iso) => Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 86400000))

// "12 dic, 8:20 a. m.", igual que los datos de ejemplo
const shortDate = (iso) =>
  new Date(iso)
    .toLocaleString('es-CO', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })
    .replace(' de ', ' ')

// ---- Comunidad ---------------------------------------------------------------

function toReport(r) {
  return {
    id: r.id,
    code: r.codigo,
    photo: fileUrl(r.fotos[0]),
    zone: r.zona ?? r.barrio ?? 'Sin lugar',
    level: r.nivel,
    waste: r.residuos.map((w) => wasteLabel[w] ?? w),
    reference: r.referencia ?? '',
    days: daysAgo(r.creado_en),
    status: statusFromApi[r.estado],
    rejectReason: r.motivo_rechazo,
  }
}

export async function loadMyReports() {
  const { reportes } = await api('/reportes/mios')
  return reportes.map(toReport)
}

export async function sendReport({ file, zone, level, waste, reference }) {
  const form = new FormData()
  form.append('foto', file)
  form.append('nivel', level)
  form.append('lugar', zone)
  if (reference.trim()) form.append('referencia', reference.trim())
  waste.forEach((w) => form.append('residuos', wasteValue[w]))
  return toReport(await api('/reportes', { method: 'POST', body: form }))
}

// Mi zona: { lat, lng } del GPS, { lugar } elegido en la lista, o nada (barrio de registro)
export function loadZoneSummary({ lat, lng, lugar } = {}) {
  const params = new URLSearchParams()
  if (lugar) params.set('lugar', lugar)
  else if (lat != null && lng != null) {
    params.set('lat', lat)
    params.set('lng', lng)
  }
  const query = params.toString()
  return api(`/lugares/mi-zona${query ? `?${query}` : ''}`)
}

// ---- Admin: zonas, pendientes y vuelos ----------------------------------------

function toPending(r) {
  return {
    id: r.codigo, // lo que se muestra
    apiId: r.id, // lo que se manda al validar o rechazar
    zone: r.zona ?? r.barrio ?? 'Sin lugar',
    level: r.nivel,
    date: shortDate(r.creado_en),
    source: r.fuente,
    flight: r.vuelo,
    photos: r.fotos.map(fileUrl),
    reference: r.referencia,
  }
}

export async function loadTerritory() {
  const [zonas, pendientes, conteo, vuelos] = await Promise.all([
    api('/zonas'),
    api('/admin/reportes/pendientes'),
    api('/admin/reportes/conteo'),
    api('/admin/vuelos'),
  ])
  return {
    zones: zonas.map((z) => ({
      id: z.id,
      name: z.nombre,
      type: zoneTypeLabel[z.tipo],
      level: z.nivel_actual,
      base: Number(z.kg_linea_base),
      now: Number(z.kg_actuales),
      week: z.reportes_7_dias,
    })),
    pending: pendientes.map(toPending),
    reviewed: Object.fromEntries(conteo.map((c) => [c.fuente, { ok: c.validados, rejected: c.rechazados }])),
    flights: vuelos.map((v) => ({
      id: v.codigo,
      zone: v.zona,
      date: shortDate(v.creado_en),
      status: flightStatus[v.estado],
      photos: v.fotos,
    })),
  }
}

export const reviewPending = (report, ok, reason) =>
  api(`/admin/reportes/${report.apiId}/${ok ? 'validar' : 'rechazar'}`, {
    method: 'POST',
    body: ok ? undefined : { motivo: reason },
  })

export function sendFlight({ zoneId, level, files }) {
  const form = new FormData()
  form.append('zona_id', zoneId)
  form.append('nivel', level)
  files.forEach((f) => form.append('fotos', f))
  return api('/admin/vuelos', { method: 'POST', body: form })
}

export const createZone = ({ name, type, base }) =>
  api('/zonas', { method: 'POST', body: { nombre: name, tipo: zoneTypeValue[type], kg_linea_base: base } })

// ---- Admin: códigos QR y precios (parte 3) ------------------------------------

const codeStatus = { sin_asignar: 'Sin asignar', asignado: 'Asignado', danado: 'Dañado' }
export const codeStatusValue = Object.fromEntries(Object.entries(codeStatus).map(([v, l]) => [l, v]))

// { type, number, status } como los usa la pantalla de Códigos QR
const toCode = (c) => ({ type: c.tipo, number: Number(c.codigo.match(/(\d+)$/)[1]), status: codeStatus[c.estado] })

export async function loadSupplies() {
  const [codigos, tabla] = await Promise.all([api('/admin/codigos'), api('/admin/precios')])
  const prices = Object.fromEntries(
    tabla.precios.map((p) => [p.material, { a: String(p.grado_a), b: String(p.grado_b) }]),
  )
  return { codes: codigos.map(toCode), prices: { ...prices, bonus: String(tabla.bono_zona_kg) } }
}

export async function createCodes(type, quantity) {
  return (await api('/admin/codigos', { method: 'POST', body: { tipo: type, cantidad: quantity } })).map(toCode)
}

export const setCodeStatus = (name, status) =>
  api(`/admin/codigos/${name}`, { method: 'PATCH', body: { estado: codeStatusValue[status] } })

export function savePrices(prices, materials) {
  return api('/admin/precios', {
    method: 'PUT',
    body: {
      precios: materials.map((m) => ({ material: m, grado_a: Number(prices[m].a), grado_b: Number(prices[m].b) })),
      bono_zona_kg: Number(prices.bonus),
    },
  })
}
