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

export const toneladas = (n) => `${n.toLocaleString('es-CO', { maximumFractionDigits: 3 })} toneladas`

export const co2 = (kg) => `${kg.toLocaleString('es-CO', { maximumFractionDigits: 1 })} kg`

// "28 dic 2026, 8:20 p. m."
export const dateTime = (iso) =>
  new Date(iso)
    .toLocaleString('es-CO', { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' })
    .replaceAll(' de ', ' ')

export const presentaciones = {
  clasificado: 'Clasificado',
  compactado: 'Compactado en pacas',
  molido: 'Molido u hojuela',
  pellet: 'Pellet',
  reutilizable: 'Producto reutilizable',
}
