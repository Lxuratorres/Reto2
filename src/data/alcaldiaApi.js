// Panel de la Alcaldía: trae los indicadores reales y los deja como los usan las pantallas.
import { api } from '../api'
import { zoneTypeLabel } from './territorioApi'

export async function loadAlcaldia() {
  const p = await api('/alcaldia/panel')
  return {
    kg: p.kg,
    paid: Math.round(p.pagado / 100000) / 10, // millones de pesos
    recyclers: { alone: p.recicladores.solos, groups: p.recicladores.en_grupos },
    daysToImprove: p.dias_para_bajar,
    goals: p.metas_cumplidas,
    companies: p.empresas.length,
    weeks: p.semanas,
    origins: p.origenes,
    benefits: p.beneficios,
    companyList: p.empresas.map((e) => ({ name: e.nombre, type: e.tipo, zone: e.zona, role: e.aporte, kg: e.kg })),
    zones: p.zonas.map((z) => ({
      name: z.nombre,
      type: zoneTypeLabel[z.tipo],
      level: z.nivel,
      base: z.kg_linea_base,
      now: z.kg_actuales,
      week: z.reportes_7_dias,
    })),
    reports: { received: p.reportes.recibidos, valid: p.reportes.validos, invalid: p.reportes.rechazados, pending: p.reportes.pendientes },
  }
}
