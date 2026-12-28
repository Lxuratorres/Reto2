// Datos ambientales publicados. Las cifras por país están en paises.json, con
// los valores tal como aparecen en cada fuente (solo redondeados).
import datos from './paises.json'

export const paises = datos.paises
export const paisPorId = new Map(paises.map((p) => [p.id, p]))

const MEIJER = {
  nombre: 'Meijer y otros (2021), Science Advances, vía Our World in Data',
  corto: 'Meijer y otros (2021)',
}
const BANCO = {
  nombre: 'Banco Mundial, What a Waste 3.0 (2026)',
  corto: 'Banco Mundial (2026)',
  url: 'https://www.worldbank.org/en/publication/what-a-waste',
}

const nf = (v, d = 0) => new Intl.NumberFormat('es-CO', { maximumFractionDigits: d }).format(v)
const kilos = (v) => (v < 0.1 ? 'Menos de 0,1 kg' : `${nf(v, 1)} kg`)
const toneladas = (t) =>
  t >= 1e6 ? `${nf(t / 1e6, 1)} ${t < 1.05e6 ? 'millón' : 'millones'} de toneladas` : `${nf(t)} toneladas`

// Ríos con mayor aporte dentro de cada país (% del plástico fluvial mundial)
const rios = {
  PHL: ['Pasig', 6.4],
  IND: ['Ulhas', 1.3],
  MYS: ['Klang', 1.3],
  VNM: ['Soai Rap', 0.4],
  THA: ['Chao Phraya', 0.4],
  CHN: ['Huangpu', 0.4],
  BGD: ['Karnaphuli', 0.3],
  LKA: ['Kelani', 0.3],
  BRA: ['Pavuna', 0.3],
  DOM: ['Ozama', 0.2],
}

export const niveles = [
  { nombre: 'Informativo', color: '#3f8fd0', tinta: '#22639a' },
  { nombre: 'Atención', color: '#f3ca4a', tinta: '#7d5b00' },
  { nombre: 'Importante', color: '#ee7d22', tinta: '#a84a00' },
  { nombre: 'Crítico', color: '#d63a34', tinta: '#b82a25' },
]

export const capas = [
  {
    id: 'mar',
    boton: 'Plástico al mar',
    problema: 'Contaminación de ríos y océanos por plásticos',
    unidad: 'toneladas al año',
    cortes: [100, 1000, 10000],
    dato: (v) => [nf(v), v === 1 ? 'tonelada de plástico al mar por año' : 'toneladas de plástico al mar por año'],
    breve: (v) => `${nf(v)} t`,
    texto: (p) =>
      `Sus ríos aportan el ${nf(p.marp[0], 2)} % del plástico que llega al mar por esta vía en el mundo.` +
      (rios[p.id] ? ` Solo el río ${rios[p.id][0]} suma cerca del ${nf(rios[p.id][1], 1)} %.` : ''),
    fuente: { ...MEIJER, url: 'https://ourworldindata.org/grapher/plastic-waste-emitted-to-the-ocean' },
    metodo: 'Estimación con un modelo de ríos, lluvia, viento, uso del suelo y residuos mal gestionados. No incluye residuos exportados.',
  },
  {
    id: 'mal',
    boton: 'Plástico mal gestionado',
    problema: 'Mala gestión de residuos plásticos',
    unidad: 'kg por persona al año',
    cortes: [5, 10, 20],
    dato: (v) => [kilos(v), 'de plástico mal gestionado por persona al año'],
    breve: kilos,
    texto: (p) =>
      `En total son ${toneladas(p.malt[0])} al año que no se reciclan, no se incineran ni llegan a rellenos sanitarios seguros.`,
    fuente: { ...MEIJER, url: 'https://ourworldindata.org/grapher/mismanaged-plastic-waste-per-capita' },
    metodo: 'Estimación. Cuenta lo quemado al aire libre, arrojado al agua o llevado a botaderos sin control.',
  },
  {
    id: 'vert',
    boton: 'Vertederos abiertos',
    problema: 'Vertederos a cielo abierto y basura sin recoger',
    unidad: '% de los residuos municipales',
    cortes: [25, 50, 75],
    dato: (v) => [`${nf(v, 1)} %`, 'de los residuos municipales va a botaderos o no se recoge'],
    breve: (v) => `${nf(v)} %`,
    texto: (p) => {
      const [, , abierto, sin] = p.vert
      if (abierto != null && sin != null)
        return `El ${nf(abierto, 1)} % termina en vertederos a cielo abierto y el ${nf(sin, 1)} % no se recoge.`
      if (abierto != null) return `Es lo que termina en vertederos a cielo abierto. El informe no detalla cuánto se queda sin recoger.`
      return `Es la parte que no se recoge. El informe no detalla cuánto termina en vertederos a cielo abierto.`
    },
    fuente: BANCO,
    metodo: 'Suma de vertido abierto y residuos sin recoger, según reportes nacionales. Se omiten países con 20 % o más sin clasificar.',
  },
  {
    id: 'gen',
    boton: 'Basura generada',
    problema: 'Generación de residuos sólidos municipales',
    unidad: 'kg por persona al día',
    cortes: null,
    dato: (v) => [`${nf(v, 2)} kg`, 'de residuos por persona al día'],
    breve: (v) => `${nf(v, 2)} kg`,
    texto: (p) => `El país produce cerca de ${toneladas(p.gen[2])} de residuos municipales al año.`,
    fuente: BANCO,
    metodo: 'Total nacional dividido entre la población. Cifras llevadas a 2022 por el Banco Mundial para poder compararlas.',
  },
]

export const nivelDe = (capa, v) => (capa.cortes ? capa.cortes.filter((c) => v >= c).length : 0)

export function anio(capa, p) {
  const y = p[capa.id][1]
  if (!Array.isArray(y)) return String(y)
  if (!y.length) return 'No indicado (informe de 2026)'
  return y.length > 1 ? `${y[0]} a ${y[y.length - 1]}` : String(y[0])
}

export function coordenadas([lon, lat]) {
  return `${nf(Math.abs(lat), 1)}° ${lat < 0 ? 'S' : 'N'}, ${nf(Math.abs(lon), 1)}° ${lon < 0 ? 'O' : 'E'}`
}

/* ---------- Indicadores mundiales ---------- */
export const mundial = {
  resumen: [
    { valor: '2.560', texto: 'millones de toneladas de residuos municipales en 2022' },
    { valor: '30 %', texto: 'de esos residuos se arroja en botaderos o no se recoge' },
    { valor: '93', texto: 'millones de toneladas de plástico mal gestionadas al año' },
  ],
  fuenteResumen: BANCO,
  // Millones de toneladas
  produccion: [
    [1950, 2], [1960, 8], [1970, 35], [1980, 70], [1990, 120], [2000, 213], [2010, 313], [2019, 460],
  ],
  fuenteProduccion: { corto: 'Geyer (2017) y OCDE (2022)', url: 'https://ourworldindata.org/grapher/global-plastics-production' },
  destino: [
    { nombre: 'Relleno sanitario', valor: 49, color: '#528844' },
    { nombre: 'Mal gestionado', valor: 22, color: '#ee7d22' },
    { nombre: 'Incinerado', valor: 19, color: '#aebfa6' },
    { nombre: 'Reciclado', valor: 9, color: '#f3ca4a' },
  ],
  fuenteDestino: { corto: 'OCDE (2023)', url: 'https://ourworldindata.org/grapher/share-plastic-fate' },
  continentes: [
    ['Asia', 81],
    ['África', 8],
    ['América del Sur', 5.5],
    ['América del Norte', 4.5],
    ['Europa', 0.6],
    ['Oceanía', 0.4],
  ],
  fuenteContinentes: {
    corto: 'Meijer y otros (2021)',
    url: 'https://ourworldindata.org/grapher/share-of-global-plastic-waste-emitted-to-the-ocean',
  },
}
