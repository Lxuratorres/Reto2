// Los tres actores de la portada, en el orden en que viaja el material
export const actores = [
  {
    id: 'comunidad',
    nombre: 'Comunidad',
    etiqueta: 'Participación ciudadana',
    texto: 'Separa, reporta los puntos críticos y canjea beneficios por participar.',
    href: '#premios',
    enlace: 'Ver los beneficios',
  },
  {
    id: 'recicladores',
    nombre: 'Recicladores',
    etiqueta: 'Recuperación de materiales',
    texto: 'Cada kilo se pesa, se paga y queda registrado: un trabajo reconocido y con más oportunidades.',
    href: '#actores',
    enlace: 'Conocer su trabajo',
  },
  {
    id: 'empresas',
    nombre: 'Empresas',
    etiqueta: 'Transformación y oportunidades',
    texto: 'Consiguen material local, clasificado y con origen verificable para fabricar de nuevo.',
    href: '#mamonal',
    enlace: 'Ver las oportunidades',
  },
]

// El viaje de cada material, en el orden en que se turnan en el 3D (portada/estudio.js)
const momentos = ['Comunidad', 'Recuperación', 'Transformación', 'Nueva oportunidad']
export const viajes = [
  [
    'Una botella se separa porque todavía sirve.',
    'Se recoge, se clasifica y se tritura en escamas.',
    'Las escamas se funden y ya son materia prima.',
    'Vuelve a la ciudad como una botella nueva.',
  ],
  [
    'Una caja se aparta limpia y seca.',
    'Se recoge, se clasifica y se corta en trozos.',
    'Los trozos se vuelven pulpa para hacer cartón.',
    'Vuelve a la ciudad como una caja nueva.',
  ],
  [
    'Un galón vacío se enjuaga y se separa.',
    'Se recoge, se clasifica y se tritura en escamas.',
    'Las escamas se funden y ya son materia prima.',
    'Vuelve a la ciudad como una matera nueva.',
  ],
].map((textos) => textos.map((texto, k) => ({ nombre: momentos[k], texto })))
