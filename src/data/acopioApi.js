// Panel del acopio: trae todo del servidor y guarda cada cambio en él.
import { api, fileUrl, photoFile } from '../api'
import { levels } from './comunidad'
import { pesos } from './formato'
import { setCatalog } from './acopio'
import { zoneTypeLabel } from './territorioApi'

const originLabel = { playa: 'Playa', cano_canal: 'Caño o canal', zona_turistica: 'Zona turística', hotel: 'Hotel', comercio: 'Comercio' }
const originValue = Object.fromEntries(Object.entries(originLabel).map(([v, l]) => [l, v]))
const groupTypeLabel = { asociacion: 'Asociación', cuadrilla: 'Cuadrilla', comunidad: 'Comunidad' }
const groupTypeValue = Object.fromEntries(Object.entries(groupTypeLabel).map(([v, l]) => [l, v]))

const hour = (iso) => new Date(iso).toLocaleTimeString('es-CO', { hour: 'numeric', minute: '2-digit' })
const day = (iso) => {
  const date = new Date(iso)
  if (date.toDateString() === new Date().toDateString()) return `Hoy, ${hour(iso)}`
  return date.toLocaleDateString('es-CO', { day: 'numeric', month: 'short' }).replace(' de ', ' ')
}
const number = (code) => Number(code.match(/(\d+)$/)[1])

export async function loadAcopio() {
  const center = await api('/acopio/centro')
  // Sin aprobar solo se abre Mi centro: el resto lo niega el servidor
  if (center.estado !== 'aprobado') return { approved: false, center }
  const [p, codes, impact, requests] = await Promise.all([
    api('/acopio/panel'),
    api('/acopio/codigos'),
    api('/acopio/transparencia'),
    api('/acopio/solicitudes'),
  ])
  const benefitName = Object.fromEntries(p.beneficios.map((b) => [b.id, b.nombre]))
  const challengeName = Object.fromEntries(p.retos.map((r) => [r.id, r.nombre]))
  const zones = p.zonas.map((z) => ({
    id: z.id,
    name: z.nombre,
    type: zoneTypeLabel[z.tipo],
    level: z.nivel,
    base: z.kg_linea_base,
    now: z.kg_actuales,
    origin: originLabel[z.origen],
    bonus: z.bono,
  }))
  const cleanPoints = p.puntos_limpios.map((c) => ({
    id: c.id,
    name: c.nombre,
    kg: c.kg ?? 0,
    bags: c.bolsas,
    type: c.materiales.join(', '),
    grade: c.grado,
    origin: originLabel[c.origen],
  }))
  // Los catálogos que usan varias pantallas (precios, destinos, metas) quedan en data/acopio.js
  setCatalog({
    prices: p.precios,
    zones,
    cleanPoints,
    destinations: [
      ...zones.map((z) => ({
        name: z.name,
        level: z.level,
        origin: z.origin,
        zoneId: z.id,
        detail: `${z.level ? `Nivel ${z.level}, ${levels[z.level - 1].label.toLowerCase()}` : 'Sin nivel'}${z.bonus ? `. Bono ${pesos(z.bonus)} por kg` : ''}`,
      })),
      ...cleanPoints.map((c) => ({
        name: c.name,
        level: null,
        origin: c.origin,
        pickupId: c.id,
        detail: `Punto limpio, ${c.kg ? `${c.kg} kg` : `${c.bags} bolsas`}`,
      })),
    ],
    benefitGoals: Object.fromEntries(p.beneficios.map((b) => [b.nombre, b.kg])),
    benefitIds: Object.fromEntries(p.beneficios.map((b) => [b.nombre, b.id])),
    challengeGoals: Object.fromEntries(p.retos.map((r) => [r.nombre, r.kg_objetivo])),
    challengeIds: Object.fromEntries(p.retos.map((r) => [r.nombre, r.id])),
    tagCodes: Object.fromEntries(codes.filter((c) => c.tag).map((c) => [c.tag, c.codigo])),
  })
  return {
    approved: true,
    center,
    codes,
    impact,
    requests,
    people: p.recicladores.map((r) => ({
      code: r.carnet,
      name: r.nombre,
      nick: r.apodo ?? '',
      group: r.grupo ?? '',
      hasDoc: r.tiene_documento,
      hasAccount: r.tiene_cuenta,
      photo: fileUrl(r.foto),
      bag: r.saco ? { code: r.saco.codigo, since: hour(r.saco.desde), zone: r.saco.destino } : null,
      progress: Object.fromEntries(Object.entries(r.progreso).map(([id, kg]) => [benefitName[id], kg])),
      waiting: r.esperan_saco.map((id) => benefitName[id]).filter(Boolean),
      deliveries: r.entregas.map((e) => [day(e.fecha), e.material, e.kg]),
    })),
    groups: p.grupos.map((g) => ({
      id: g.id,
      name: g.nombre,
      type: groupTypeLabel[g.tipo],
      zone: g.zona ?? '',
      members: g.miembros,
      challenge: g.reto?.nombre ?? '',
      kg: g.reto?.kg ?? 0,
      offers: g.retos_disponibles.map((id) => challengeName[id]).filter(Boolean),
    })),
    freeBags: p.sacos_libres,
    freeCards: p.carnets_libres,
    otherBags: 0,
    otherBenefits: 0,
    newPeople: p.nuevos_semana,
    day: {
      paid: p.dia.pagado,
      rejected: p.dia.kg_rechazados,
      attended: p.dia.atendidos,
      highZones: p.dia.kg_zonas_altas,
      types: p.dia.por_material,
      origins: Object.fromEntries(Object.entries(p.dia.por_origen).map(([o, kg]) => [originLabel[o], kg])),
    },
    stock: p.inventario.map((s) => ({ type: s.material, grade: s.grado, kg: s.kg })),
    entries: p.entradas.map((e) => ({ type: e.material, grade: e.grado, kg: e.kg, date: day(e.fecha), person: e.reciclador, bag: e.saco })),
    orders: p.pedidos.map((o) => ({
      id: o.id,
      code: o.codigo,
      company: o.empresa,
      type: o.material,
      grade: o.grado,
      kg: o.kg,
      date: o.fecha,
      state: o.estado,
    })),
    lots: p.lotes.map((l) => ({
      id: number(l.codigo),
      apiId: l.id,
      type: l.material,
      grade: l.grado,
      kg: l.kg,
      company: l.empresa ?? '',
      state: l.estado,
      name: l.nombre ?? '',
      form: l.presentacion,
      price: l.precio_kg,
      certificate: l.certificado,
    })),
  }
}

export async function registerPerson(form) {
  const body = new FormData()
  body.append('nombre', form.name.trim())
  body.append('carnet', form.code)
  if (form.doc) body.append('documento', form.doc)
  if (form.phone) body.append('telefono', form.phone)
  const photo = await photoFile(form.photo)
  if (photo) body.append('foto', photo)
  return api('/acopio/recicladores', { method: 'POST', body })
}

export const giveBag = (person, bag, destination) =>
  api('/acopio/sacos/entregar', {
    method: 'POST',
    body: { carnet: person.code, saco: bag, zona_id: destination.zoneId ?? null, publicacion_id: destination.pickupId ?? null },
  })

// lines: [{ type, kg, ok }]; benefitIds: beneficios que se entregan en el mismo momento
export async function receiveBag({ bag, origin, grade, lines, photo, zoneId }, benefitIds) {
  const body = new FormData()
  body.append('saco', bag)
  body.append('origen', originValue[origin])
  body.append('grado', grade)
  body.append('lineas', JSON.stringify(lines.map((l) => ({ material: l.type, kg: l.kg, aceptado: l.ok }))))
  benefitIds.forEach((id) => body.append('beneficios', id))
  if (zoneId) body.append('zona_id', zoneId)
  const file = await photoFile(photo, 'bascula.jpg')
  if (file) body.append('foto', file)
  return api('/acopio/entregas', { method: 'POST', body })
}

export const giveBenefit = (person, benefitId) =>
  api(`/acopio/recicladores/${person.code}/beneficios/${benefitId}`, { method: 'POST' })

export const createGroup = ({ name, type, zone }) =>
  api('/acopio/grupos', { method: 'POST', body: { nombre: name, tipo: groupTypeValue[type], zona: zone || null } })

export const changeGroup = (person, groupId) =>
  api(`/acopio/recicladores/${person.code}/grupo`, { method: 'PUT', body: { grupo_id: groupId } })

export const joinChallenge = (group, challengeId) =>
  api(`/acopio/grupos/${group.id}/retos/${challengeId}`, { method: 'POST' })

// Producto que se vende: sale del inventario (o arma un pedido) y luego recibe su certificado
export async function createLot({ type, grade, order, name, form, kg, price, text, photo }) {
  const lot = await api('/acopio/lotes', {
    method: 'POST',
    body: {
      ...(order ? { pedido_id: order.id } : { material: type, grado: grade, kg }),
      nombre: name.trim(),
      presentacion: form,
      descripcion: text.trim() || null,
      precio_kg: price === '' ? null : Number(price),
    },
  })
  const file = await photoFile(photo, 'producto.jpg')
  if (file) {
    const body = new FormData()
    body.append('foto', file)
    await api(`/acopio/lotes/${lot.id}/foto`, { method: 'POST', body })
  }
  return lot
}

export function uploadCertificate(lot, { number: code, issuer, date, file }) {
  const body = new FormData()
  body.append('numero', code.trim())
  body.append('emisor', issuer.trim())
  body.append('fecha', date)
  body.append('archivo', file)
  return api(`/acopio/lotes/${lot.apiId}/certificado`, { method: 'POST', body })
}

export const undoLot = (lot) => api(`/acopio/lotes/${lot.apiId}`, { method: 'DELETE' })

// ---- Códigos QR, rastro de sacos y solicitudes ---------------------------------
export const createCodes = (type, quantity) => api('/acopio/codigos', { method: 'POST', body: { tipo: type, cantidad: quantity } })
export const setCodeState = (code, estado) => api(`/acopio/codigos/${code}`, { method: 'PATCH', body: { estado } })
export const setTag = (code, tag) => api(`/acopio/codigos/${code}/tag`, { method: 'PUT', body: { tag } })
export const createDestination = ({ name, type, level, place }) =>
  api('/acopio/destinos', { method: 'POST', body: { nombre: name, tipo: type, nivel: level || null, ...place } })
export const saveCenterPrices = (rows) =>
  api('/acopio/precios', { method: 'PUT', body: { precios: rows.map((r) => ({ material: r.type, grado: r.grade, precio_kg: r.price })) } })
export const saveZone = (zone, change) => api(`/acopio/zonas/${zone.id}`, { method: 'PATCH', body: change })
export const bagHistory = (code) => api(`/acopio/sacos/${encodeURIComponent(code)}`)
export const trackBag = (code, point) => api(`/acopio/sacos/${code}/rastreo`, { method: 'POST', body: point })
export const acceptRequest = (request, card) =>
  api(`/acopio/solicitudes/${request.id}/aceptar`, { method: 'POST', body: { carnet: card || null } })
export const rejectRequest = (request) => api(`/acopio/solicitudes/${request.id}/rechazar`, { method: 'POST' })
export const addDocument = (person, documento) =>
  api(`/acopio/recicladores/${person.code}`, { method: 'PATCH', body: { documento } })

export const prepareOrder = (order) => api(`/acopio/pedidos/${order.id}/preparar`, { method: 'POST' })

export const dispatchLot = (lot) => api(`/acopio/lotes/${lot.apiId}/despachar`, { method: 'POST' })
