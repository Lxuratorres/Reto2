// Formatos de kilos, pesos y fechas

export const kilos = (n) => `${n.toLocaleString('es-CO')} kg`

export const pesos = (n) => `$${Math.round(n).toLocaleString('es-CO')}`

export const percent = (n) => `${n.toLocaleString('es-CO', { maximumFractionDigits: 1 })} %`

// Fecha de hoy como la usan los campos de fecha: 2026-12-31
export const today = () => new Date().toLocaleDateString('en-CA')

export const shortDate = (date) =>
  new Date(`${date}T00:00`)
    .toLocaleDateString('es-CO', { day: 'numeric', month: 'short', year: 'numeric' })
    .replaceAll(' de ', ' ')

export const timeNow = () => new Date().toLocaleTimeString('es-CO', { hour: 'numeric', minute: '2-digit' })
