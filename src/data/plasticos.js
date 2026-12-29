// Los siete tipos de plástico, según el número que lleva cada envase
export const plasticos = [
  {
    code: 1,
    sigla: 'PET',
    nombre: 'Tereftalato de polietileno',
    donde: 'Botellas de agua, gaseosa y aceite; bandejas transparentes de comida.',
    efecto: 'Se parte en microplásticos que llegan al mar y pueden volver a nosotros en el pescado, las bebidas y la sal.',
    vida: 'Fibra para ropa y alfombras, y botellas nuevas.',
    recicla: 'si',
    nota: 'Entrégalo vacío y aplastado',
  },
  {
    code: 2,
    sigla: 'PEAD',
    nombre: 'Polietileno de alta densidad',
    donde: 'Galones de leche y jugo; envases de detergente, champú y cloro.',
    efecto: 'Resiste décadas o siglos al sol y al agua: se acumula en rellenos, caños y playas.',
    vida: 'Tubos, botellas de detergente y muebles de jardín.',
    recicla: 'si',
    nota: 'Enjuágalo antes de entregarlo',
  },
  {
    code: 3,
    sigla: 'PVC',
    nombre: 'Policloruro de vinilo',
    donde: 'Tubos, mangueras, cables, cortinas de baño y algunos empaques.',
    efecto: 'Si se quema a cielo abierto puede liberar dioxinas y gases tóxicos. Sus aditivos pueden pasar al suelo y al agua.',
    vida: 'Paneles, tarimas y tapetes, aunque se recicla poco.',
    recicla: 'dificil',
    nota: 'No lo mezcles con los demás',
  },
  {
    code: 4,
    sigla: 'PEBD',
    nombre: 'Polietileno de baja densidad',
    donde: 'Bolsas de mercado y de pan, plástico para envolver, empaques flexibles.',
    efecto: 'Las tortugas pueden confundir las bolsas con medusas. En la ciudad tapan alcantarillas y empeoran las inundaciones.',
    vida: 'Papeleras, tuberías y baldosas.',
    recicla: 'limitado',
    nota: 'Debe llegar limpio y seco',
  },
  {
    code: 5,
    sigla: 'PP',
    nombre: 'Polipropileno',
    donde: 'Tapas, tarrinas, pitillos y recipientes para el microondas.',
    efecto: 'Las piezas pequeñas se pierden en la basura común y terminan convertidas en microplásticos.',
    vida: 'Escobas, cepillos, baldes y bandejas.',
    recicla: 'si',
    nota: 'Separa las tapas de la botella',
  },
  {
    code: 6,
    sigla: 'PS',
    nombre: 'Poliestireno (icopor)',
    donde: 'Icopor de comida para llevar, vasos y platos desechables, bandejas de carne.',
    efecto: 'Se desmorona en bolitas que flotan y se esparcen por playas y manglares.',
    vida: 'Es difícil: casi nunca vuelve como producto nuevo.',
    recicla: 'dificil',
    nota: 'Mejor reemplázalo por reutilizables',
  },
  {
    code: 7,
    sigla: 'OTROS',
    nombre: 'Otros y mezclas',
    donde: 'Paquetes de mecato, empaques metalizados, policarbonato y mezclas de capas.',
    efecto: 'Sus capas son difíciles de separar, por eso suele terminar enterrado o quemado.',
    vida: 'Es el grupo más difícil: casi nunca vuelve.',
    recicla: 'dificil',
    nota: 'Mejor evítalo desde la compra',
  },
]

// Usos después del reciclaje, según la Comunidad de Madrid
export const fuenteVida = 'https://www.comunidad.madrid/node/75726'

export const reciclaje = { si: 'Se recicla', limitado: 'Reciclaje limitado', dificil: 'Difícil de reciclar' }

// PNUMA (2021): 9-14 millones de toneladas al año en 2016; 23-37 en 2040 si nada cambia
export const futuro = {
  sin: { valor: '23 a 37', texto: 'millones de toneladas de plástico al año llegarían a ríos, lagos y mares en 2040 si nada cambia.' },
  con: { valor: '9 a 14', texto: 'millones de toneladas llegaron en 2016. Regular y reciclar evita que esa cifra siga creciendo.' },
  fuente: 'https://www.unep.org/news-and-stories/press-release/comprehensive-assessment-marine-litter-and-plastic-pollution',
}

// Mismos actores y mismas maquetas que en la portada; aquí el centro de acopio va aparte del reciclador
export const actores = [
  {
    id: 'comunidad',
    nombre: 'La comunidad',
    verbo: 'Separa',
    hace: 'Aparta en casa lo que todavía sirve y reporta con una foto los puntos donde se acumulan residuos.',
    clave: 'Qué gana',
    detalle: 'Un barrio más limpio y beneficios que se canjean con cada reporte verificado.',
    enlace: { href: '#registro', texto: 'Quiero reciclar' },
  },
  {
    id: 'reciclador',
    nombre: 'El reciclador',
    verbo: 'Recoge',
    hace: 'Recoge el material en playas, caños y barrios, y lo lleva al centro de acopio.',
    clave: 'Qué gana',
    detalle: 'Pago por cada kilo, bonos en zonas críticas, beneficios y un historial que respalda su trabajo.',
    enlace: { href: '#registro/reciclador', texto: 'Únete como reciclador' },
  },
  {
    id: 'acopio',
    nombre: 'El centro de acopio',
    verbo: 'Clasifica',
    hace: 'Recibe, pesa y clasifica el material por tipo, y registra cada entrega.',
    clave: 'Qué gana',
    detalle: 'Lotes con código QR y trazabilidad: material mejor clasificado, más fácil de vender.',
    enlace: { href: '#registro-centro', texto: 'Inscribir mi centro' },
  },
  {
    id: 'empresa',
    nombre: 'La empresa que compra',
    verbo: 'Transforma',
    hace: 'Compra el material clasificado y lo convierte en materia prima para productos nuevos.',
    clave: 'Qué gana',
    detalle: 'Suministro local con origen verificable y datos para sustentar su impacto ambiental.',
    enlace: { href: '#mamonal', texto: 'Ver oportunidades' },
  },
]
