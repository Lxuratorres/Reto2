import { zonePoints } from './mapPoints'

// Mapa ilustrado de Cartagena (esquemático, no está a escala).
// Todo usa las unidades del diseño: x hacia la derecha, y hacia abajo.

// Parte del dibujo que se ve al abrir el mapa: [x, y, ancho, alto]
export const designView = [-40, 0, 690, 410]
// En pantallas angostas se encuadra solo la ciudad
export const narrowView = [-40, 0, 500, 410]

// El dibujo es más grande que la vista para que al arrastrar no haya vacíos
export const canvasBox = [-600, -500, 1900, 1400]

const [cx, cy, cw, ch] = canvasBox

export const illustratedSvg = `
  <rect x="${cx}" y="${cy}" width="${cw}" height="${ch}" fill="#fef5e4"/>
  <g fill="#cdd9c1" stroke="#7f9f6e" stroke-width="1.4">
    <path d="M620,-510 L346,0 C325,25 305,50 298,80 C290,115 265,135 225,150 C190,163 150,175 138,200 C126,225 122,250 113,268 C104,285 100,295 108,301 C120,308 145,308 155,304 C162,298 158,285 162,265 C166,245 166,222 174,218 C186,212 192,245 212,262 C224,275 222,300 218,325 C214,355 225,385 240,410 C270,480 280,700 300,910 L-610,910 L-610,-510 Z"/>
    <circle cx="64" cy="366" r="53" fill="#fef5e4"/>
  </g>
  <g fill="#cdd9c1">
    <path d="M338,36 C380,32 435,80 435,125 C435,170 400,237 350,237 C310,237 290,222 286,180 C284,155 296,142 306,128 C320,108 328,92 331,70 C333,52 330,38 338,36 Z"/>
    <circle cx="196" cy="202" r="9"/>
  </g>
  <path d="M210,181 Q250,170 283,142" fill="none" stroke="#cdd9c1" stroke-width="4" stroke-linecap="round"/>
  <g fill="none" stroke="#ffffff" stroke-width="3" stroke-linecap="round">
    <path d="M206,204 Q300,262 488,307"/>
    <path d="M298,230 Q340,160 408,101"/>
    <path d="M238,262 Q242,330 264,392"/>
    <path d="M364,304 L403,364"/>
  </g>
`

export const mapLabels = [
  { text: 'La Boquilla', at: [290, 14] },
  { text: 'Crespo', at: [215, 112] },
  { text: 'Centro Histórico', at: [112, 168] },
  { text: 'Bocagrande', at: [76, 250] },
  { text: 'Castillogrande', at: [132, 320] },
  { text: 'Tierrabomba', at: [-8, 331] },
  { text: 'Manga', at: [226, 261] },
  { text: 'Olaya Herrera', at: [402, 215] },
  { text: 'El Pozón', at: [418, 254] },
  { text: 'Mamonal', at: [288, 394] },
  { text: 'Turbaco →', at: [515, 363] },
  { text: 'Mar Caribe', at: [5, 117], water: true },
  { text: 'Ciénaga de la Virgen', at: [372, 127], water: true },
  { text: 'Bahía de Cartagena', at: [167, 357], water: true },
]

// Lugar que ocupa cada zona en el dibujo: [x inicial, y inicial, x final, y final]
const zoneAreas = {
  'La Boquilla': [302, 40, 326, 134],
  Crespo: [212, 140, 270, 176],
  'Centro Histórico': [150, 184, 174, 206],
  Getsemaní: [166, 198, 181, 212],
  Bocagrande: [130, 225, 148, 285],
  Castillogrande: [122, 291, 148, 300],
  Manga: [208, 226, 232, 250],
  'Pie de la Popa': [238, 205, 275, 228],
  'Barrio Chino': [262, 242, 302, 266],
  'El Bosque': [234, 270, 256, 292],
  Zaragocilla: [275, 285, 315, 310],
  Ternera: [300, 326, 345, 362],
  'Olaya Herrera': [306, 180, 362, 228],
  'El Pozón': [392, 268, 442, 292],
  Mamonal: [236, 335, 256, 385],
  Tierrabomba: [38, 342, 90, 392],
}

// Rango de coordenadas reales de cada zona
const ranges = {}
zonePoints.forEach(([lat, lng, , zone]) => {
  const r = (ranges[zone] ??= { s: lat, n: lat, w: lng, e: lng })
  r.s = Math.min(r.s, lat)
  r.n = Math.max(r.n, lat)
  r.w = Math.min(r.w, lng)
  r.e = Math.max(r.e, lng)
})

// Lleva cada punto a su zona del dibujo, conservando su posición relativa
export const illustratedPoints = zonePoints
  .filter(([, , , zone]) => zoneAreas[zone])
  .map(([lat, lng, type, zone]) => {
    const [x0, y0, x1, y1] = zoneAreas[zone]
    const { s, n, w, e } = ranges[zone]
    return {
      x: x0 + ((lng - w) / (e - w || 1)) * (x1 - x0),
      y: y0 + ((n - lat) / (n - s || 1)) * (y1 - y0),
      type,
      zone,
    }
  })
