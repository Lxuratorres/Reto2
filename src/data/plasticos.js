// Los siete tipos de plástico, según el número que lleva cada envase
export const plasticos = [
  {
    code: 1,
    sigla: 'PET',
    nombre: 'Tereftalato de polietileno',
    donde: 'Botellas de agua, gaseosa y aceite; bandejas transparentes de comida.',
    efecto: 'Se parte en microplásticos que llegan al mar y pueden volver a nosotros en el pescado, las bebidas y la sal.',
    recicla: 'si',
    nota: 'Entrégalo vacío y aplastado',
  },
  {
    code: 2,
    sigla: 'PEAD',
    nombre: 'Polietileno de alta densidad',
    donde: 'Galones de leche y jugo; envases de detergente, champú y cloro.',
    efecto: 'Resiste décadas o siglos al sol y al agua: se acumula en rellenos, caños y playas.',
    recicla: 'si',
    nota: 'Enjuágalo antes de entregarlo',
  },
  {
    code: 3,
    sigla: 'PVC',
    nombre: 'Policloruro de vinilo',
    donde: 'Tubos, mangueras, cables, cortinas de baño y algunos empaques.',
    efecto: 'Si se quema a cielo abierto puede liberar dioxinas y gases tóxicos. Sus aditivos pueden pasar al suelo y al agua.',
    recicla: 'dificil',
    nota: 'No lo mezcles con los demás',
  },
  {
    code: 4,
    sigla: 'PEBD',
    nombre: 'Polietileno de baja densidad',
    donde: 'Bolsas de mercado y de pan, plástico para envolver, empaques flexibles.',
    efecto: 'Las tortugas pueden confundir las bolsas con medusas. En la ciudad tapan alcantarillas y empeoran las inundaciones.',
    recicla: 'limitado',
    nota: 'Debe llegar limpio y seco',
  },
  {
    code: 5,
    sigla: 'PP',
    nombre: 'Polipropileno',
    donde: 'Tapas, tarrinas, pitillos y recipientes para el microondas.',
    efecto: 'Las piezas pequeñas se pierden en la basura común y terminan convertidas en microplásticos.',
    recicla: 'si',
    nota: 'Separa las tapas de la botella',
  },
  {
    code: 6,
    sigla: 'PS',
    nombre: 'Poliestireno (icopor)',
    donde: 'Icopor de comida para llevar, vasos y platos desechables, bandejas de carne.',
    efecto: 'Se desmorona en bolitas que flotan y se esparcen por playas y manglares.',
    recicla: 'dificil',
    nota: 'Mejor reemplázalo por reutilizables',
  },
  {
    code: 7,
    sigla: 'OTROS',
    nombre: 'Otros y mezclas',
    donde: 'Paquetes de mecato, empaques metalizados, policarbonato y mezclas de capas.',
    efecto: 'Sus capas son difíciles de separar, por eso suele terminar enterrado o quemado.',
    recicla: 'dificil',
    nota: 'Mejor evítalo desde la compra',
  },
]

export const reciclaje = { si: 'Se recicla', limitado: 'Reciclaje limitado', dificil: 'Difícil de reciclar' }

// PNUMA (2021): 9-14 millones de toneladas al año en 2016; 23-37 en 2040 si nada cambia
export const futuro = {
  sin: { valor: '23 a 37', texto: 'millones de toneladas de plástico al año llegarían a ríos, lagos y mares en 2040 si nada cambia.' },
  con: { valor: '9 a 14', texto: 'millones de toneladas llegaron en 2016. Regular y reciclar evita que esa cifra siga creciendo.' },
  fuente: 'https://www.unep.org/news-and-stories/press-release/comprehensive-assessment-marine-litter-and-plastic-pollution',
}

export const actores = [
  {
    id: 'reciclador',
    nombre: 'El reciclador',
    verbo: 'Recoge',
    hace: 'Recoge el plástico en las zonas críticas de la ciudad y lo lleva al centro de acopio.',
    clave: 'Qué gana',
    detalle: 'Pago por lo que recoge y beneficios de los aliados: alimentación, bonos, ropa y conectividad.',
    enlace: { href: '#registro/reciclador', texto: 'Únete como reciclador' },
  },
  {
    id: 'acopio',
    nombre: 'El centro de acopio',
    verbo: 'Clasifica',
    hace: 'Recibe, pesa y clasifica el plástico por tipo, del 1 al 7, y registra cada entrega.',
    clave: 'Por qué importa',
    detalle: 'Mezclado, el plástico pierde valor. Su registro permite seguir el material durante todo el ciclo.',
  },
  {
    id: 'empresa',
    nombre: 'La empresa que compra',
    verbo: 'Transforma',
    hace: 'Compra el plástico ya clasificado y lo convierte en materia prima para nuevos productos.',
    clave: 'Qué aporta',
    detalle: 'Demanda para el material recuperado e incentivos para los recicladores.',
    enlace: { href: '#mamonal', texto: 'Ver el recorrido' },
  },
]
