// Panel del acopio: trae todo del servidor y guarda cada cambio en él.
import { api, fileUrl, photoFile } from '../api'
import { levels } from './comunidad'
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
  const p = await api('/acopio/panel')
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
    prices: { ...p.precios, bonus: String(p.bono_zona_kg) },
    zones,
    cleanPoints,
    destinations: [
      ...zones.map((z) => ({
        name: z.name,
        level: z.level,
        origin: z.origin,
        zoneId: z.id,
        detail: z.level ? `Nivel ${z.level}, ${levels[z.level - 1].label.toLowerCase()}` : 'Sin nivel',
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
    minBonusLevel: p.nivel_minimo_bono,
  })
  return {
    center: p.acopio,
    people: p.recicladores.map((r) => ({
      code: r.carnet,
      name: r.nombre,
      nick: r.apodo ?? '',
      group: r.grupo ?? '',
      photo: fileUrl(r.foto),
      bag: r.saco ? { code: r.saco.codigo, since: hour(r.saco.desde), zone: r.saco.destino } : null,
      progress: Object.fromEntries(Object.entries(r.progreso).map(([id, kg]) => [benefitName[id], kg])),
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
export async function receiveBag({ bag, origin, grade, lines, photo }, benefitIds) {
  const body = new FormData()
  body.append('saco', bag)
  body.append('origen', originValue[origin])
  body.append('grado', grade)
  body.append('lineas', JSON.stringify(lines.map((l) => ({ material: l.type, kg: l.kg, aceptado: l.ok }))))
  benefitIds.forEach((id) => body.append('beneficios', id))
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

export const createLot = ({ type, grade }, order) =>
  api('/acopio/lotes', {
    method: 'POST',
    body: order ? { pedido_id: order.id } : { material: type, grado: grade },
  })

export const prepareOrder = (order) => api(`/acopio/pedidos/${order.id}/preparar`, { method: 'POST' })

export const dispatchLot = (lot) => api(`/acopio/lotes/${lot.apiId}/despachar`, { method: 'POST' })
