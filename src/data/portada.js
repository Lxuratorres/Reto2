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

// El viaje de un residuo: lo cuenta el 3D una sola vez, al terminar la entrada (portada/composicion.js)
export const viaje = [
  { nombre: 'Comunidad', texto: 'Una botella se separa porque todavía sirve.' },
  { nombre: 'Recuperación', texto: 'Se recoge, se clasifica y se tritura en escamas.' },
  { nombre: 'Transformación', texto: 'Las escamas se funden y ya son materia prima.' },
  { nombre: 'Nueva oportunidad', texto: 'Vuelve a la ciudad como un producto nuevo.' },
]
