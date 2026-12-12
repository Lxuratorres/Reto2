const EL_UNIVERSAL = 'https://www.eluniversal.com.co/cartagena'

const links = {
  dnp: 'https://www.dnp.gov.co/Prensa_/Noticias/Paginas/el-gobierno-del-cambio-le-cumple-a-los-recicladores-de-oficio-y-sus-organizaciones.aspx',
  puntos: `${EL_UNIVERSAL}/2025/03/09/cartagena-lucha-contra-54-puntos-criticos-de-basura/`,
  pacaribe: `${EL_UNIVERSAL}/2026/02/05/pacaribe-impulsa-una-cartagena-mas-limpia-y-habitable-asi-fueron-los-resultados-ambientales-de-2025/`,
  fiestas: `${EL_UNIVERSAL}/2025/11/19/mas-de-180-toneladas-de-residuos-recogidos-en-fiestas-de-independencia/`,
  cambio:
    'https://cambiocolombia.com/pais/articulo/2025/3/cartagena-en-riesgo-de-crisis-sanitaria-por-basuras-la-alcaldia-tiene-dos-meses-para-resolver',
}

export const stats = [
  { value: '16,9 %', text: 'de los residuos ordinarios se aprovecha en Colombia', source: 'DNP, enero 2025', href: links.dnp },
  { value: '21 %', text: 'de los municipios del país aprovecha sus residuos', source: 'DNP, enero 2025', href: links.dnp },
  { value: '306 mil t', text: 'de residuos recolectó Pacaribe en Cartagena en 2025', source: 'El Universal, feb. 2026', href: links.pacaribe },
  { value: '54', text: 'puntos críticos de basura enfrenta Cartagena', source: 'El Universal, mar. 2025', href: links.puntos },
]

export const featured = {
  tag: 'Puntos críticos',
  date: 'El Universal · Mar. 2025',
  title: 'Cartagena lucha contra 54 puntos críticos de basura',
  text: 'En estos puntos se recogen cerca de 1.560 toneladas de residuos mixtos al mes, según el operador de aseo Veolia.',
  cta: 'Leer en El Universal',
  href: links.puntos,
}

export const news = [
  {
    theme: 'white',
    tag: 'Balance anual',
    date: 'El Universal · Feb. 2026',
    title: 'Pacaribe recolectó más de 306 mil toneladas de residuos en 2025',
    text: 'El balance del operador muestra la magnitud del reto de mantener limpia a La Heroica.',
    cta: 'Leer en El Universal',
    href: links.pacaribe,
  },
  {
    theme: 'soft',
    tag: 'Eventos',
    date: 'El Universal · Nov. 2025',
    title: 'Fiestas de Independencia dejaron 186 toneladas de residuos',
    text: 'Un operativo especial recogió la basura antes, durante y después de las celebraciones.',
    cta: 'Leer en El Universal',
    href: links.fiestas,
  },
  {
    theme: 'yellow',
    tag: 'Relleno sanitario',
    date: 'Cambio · Mar. 2025',
    title: '¿Cartagena en riesgo de crisis sanitaria por basuras?',
    text: 'El vencimiento del contrato del relleno Loma de Los Cocos puso en alerta a la ciudad.',
    cta: 'Leer en Cambio',
    href: links.cambio,
  },
]
