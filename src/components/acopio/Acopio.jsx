import { loadAcopio } from '../../data/acopioApi'
import Gestion, { Remoto } from '../panel/Gestion'
import { trackNames } from '../panel/Rastro'
import Cartelera from './Cartelera'
import Entregar from './Entregar'
import Grupos from './Grupos'
import Inicio from './Inicio'
import Lotes from './Lotes'
import MiCentro from './MiCentro'
import PreciosZonas from './PreciosZonas'
import Recibir from './Recibir'
import Recicladores from './Recicladores'
import Sacos from './Sacos'
import Transparencia from './Transparencia'
import '../panel/Centro.css'
import './Acopio.css'

// Lo que hicieron los recicladores mientras el panel estaba abierto
function news(before, now) {
  if (!now.approved || !before.approved) return []
  const asked = now.requests.filter((r) => !before.requests.some((b) => b.id === r.id))
  const moved = now.codes.filter((c) => {
    const old = before.codes.find((b) => b.codigo === c.codigo)?.ultimo_punto?.fecha
    return c.ultimo_punto && c.ultimo_punto.fecha !== old
  })
  return [
    ...asked.map((r) => `${r.nombre} quiere entrar a tu centro.`),
    ...moved.map((c) => `${c.persona}, saco ${c.codigo}: ${trackNames[c.ultimo_punto.estado].toLowerCase()}${c.ultimo_punto.zona ? ` en ${c.ultimo_punto.zona}` : ''}.`),
  ]
}

const screens = {
  inicio: {
    label: 'Inicio',
    icon: 'home',
    text: 'Elige el siguiente paso de tu turno.',
    Screen: Inicio,
  },
  entregar: {
    label: 'Entregar saco',
    short: 'Entregar',
    icon: 'bag',
    text: 'Registra el saco vacío que se lleva cada reciclador.',
    Screen: Entregar,
  },
  recibir: {
    label: 'Recibir material',
    short: 'Recibir',
    icon: 'scan',
    text: 'Lee el saco, pesa lo que trae y paga.',
    Screen: Recibir,
  },
  recicladores: {
    label: 'Recicladores',
    short: 'Personas',
    icon: 'user',
    text: 'Busca a una persona o registra una nueva.',
    Screen: Recicladores,
    count: (data) => data.requests.length,
  },
  sacos: {
    label: 'Sacos y QR',
    short: 'QR',
    icon: 'qr',
    text: 'De quién es cada saco, por dónde va y qué trajo.',
    Screen: Sacos,
  },
  grupos: {
    label: 'Grupos',
    icon: 'users',
    text: 'Cada persona está en un solo grupo y puede cambiar cuando quiera.',
    Screen: Grupos,
  },
  lotes: {
    label: 'Productos y lotes',
    short: 'Productos',
    icon: 'truck',
    text: 'Carga lo que ya procesaste, súbele su certificado y véndelo a las empresas.',
    Screen: Lotes,
  },
  precios: {
    label: 'Precios y zonas',
    short: 'Precios',
    icon: 'price',
    text: 'Lo que pagas por kilo, el nivel de cada zona y su bono.',
    Screen: PreciosZonas,
  },
  transparencia: {
    label: 'Transparencia',
    short: 'Cuentas',
    icon: 'leaf',
    text: 'Lo que se ha pagado, lo que se ha reciclado y la huella de carbono evitada.',
    Screen: Transparencia,
  },
  centro: {
    label: 'Mi centro',
    short: 'Centro',
    icon: 'shield',
    text: 'Tus documentos y la ficha con la que las empresas te verifican.',
    Screen: MiCentro,
  },
  cartelera: {
    label: 'Cartelera',
    icon: 'screen',
    text: 'Para mostrar a los recicladores a dónde conviene ir hoy.',
    Screen: Cartelera,
  },
}

export default function Acopio({ view }) {
  return (
    <Remoto load={loadAcopio}>
      {(data) => (
        <Gestion base="acopio" role={data.center.nombre} screens={data.approved ? screens : { centro: screens.centro }} initialData={data} view={view} reload={loadAcopio} news={news} />
      )}
    </Remoto>
  )
}
