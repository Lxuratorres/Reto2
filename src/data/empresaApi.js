// Panel de empresa aliada: beneficios, material listo y retos, guardados en el servidor.
import { api, fileUrl, photoFile } from '../api'
import { allZones } from './empresa'

const typeLabel = {
  alimentacion: 'Alimentación',
  ropa: 'Ropa',
  datos_moviles: 'Datos móviles',
  salud: 'Salud',
  dinero: 'Dinero',
  bono: 'Bono',
  conectividad: 'Conectividad',
  otro: 'Otro',
}
const typeValue = Object.fromEntries(Object.entries(typeLabel).map(([v, l]) => [l, v]))
const pickupStatus = { publicado: 'Publicado', asignado: 'Asignado', recogido: 'Recogido' }
const zoneValue = (zone) => (zone === allZones ? null : zone)

export async function loadEmpresa() {
  const p = await api('/empresa/panel')
  return {
    company: p.empresa,
    address: p.direccion ?? '',
    benefits: p.beneficios.map((b) => ({
      id: b.id,
      type: typeLabel[b.tipo],
      name: b.nombre,
      kg: b.kg,
      slots: b.cupos,
      used: b.usados,
      zone: b.zona ?? allZones,
      until: b.hasta,
    })),
    week: p.semana,
    zones: p.zonas,
    gradeA: p.kg_grado_a,
    reduction: p.reduccion,
    goals: p.metas_cumplidas,
    pickups: p.publicaciones.map((m) => ({
      id: m.id,
      place: m.lugar,
      types: m.materiales,
      kg: m.kg,
      bags: m.bolsas,
      hours: m.horario,
      status: pickupStatus[m.estado],
      photo: fileUrl(m.foto),
    })),
    challenges: p.retos.map((r) => ({
      id: r.id,
      name: r.nombre,
      goal: r.kg_objetivo,
      start: r.inicio,
      end: r.fin,
      zone: r.zona ?? allZones,
      max: r.max_grupos,
      prize: r.premio,
      perPerson: r.por_persona,
      sponsors: r.patrocinadores,
      groups: r.grupos.map((g) => ({ name: g.nombre, kg: g.kg, invited: g.invitado, members: g.miembros })),
    })),
    zoneOptions: [allZones, ...p.catalogo.zonas],
    groups: p.catalogo.grupos, // { nombre: participantes }
    sponsors: p.catalogo.patrocinadores,
  }
}

export const createBenefit = (form) =>
  api('/empresa/beneficios', {
    method: 'POST',
    body: {
      tipo: typeValue[form.type],
      nombre: form.name.trim(),
      kg: Number(form.kg),
      cupos: Number(form.slots),
      zona: zoneValue(form.zone),
      hasta: form.until,
    },
  })

export async function publishMaterial(form) {
  const body = new FormData()
  form.types.forEach((t) => body.append('materiales', t))
  if (Number(form.kg) > 0) body.append('kg', Number(form.kg))
  if (Number(form.bags) > 0) body.append('bolsas', Number(form.bags))
  body.append('direccion', form.place.trim())
  body.append('horario', form.hours.trim())
  const photo = await photoFile(form.photo)
  if (photo) body.append('foto', photo)
  return api('/empresa/material', { method: 'POST', body })
}

export const removeMaterial = (pickup) => api(`/empresa/material/${pickup.id}`, { method: 'DELETE' })

export const createChallenge = (form) =>
  api('/empresa/retos', {
    method: 'POST',
    body: {
      nombre: form.name.trim(),
      kg_objetivo: Number(form.goal),
      inicio: form.start,
      fin: form.end,
      zona: zoneValue(form.zone),
      abierto: form.open,
      max_grupos: Number(form.max) || null,
      grupos: form.open ? [] : form.groups,
      por_persona: form.perPerson,
      premio: form.prize.trim(),
      cupos: Number(form.slots),
      patrocinadores: form.sponsors,
    },
  })
