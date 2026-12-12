import { initialData } from '../../data/admin'
import Gestion from '../panel/Gestion'
import Codigos from './Codigos'
import Dron from './Dron'
import Pendientes from './Pendientes'
import Precios from './Precios'
import Resumen from './Resumen'
import Zonas from './Zonas'

const screens = {
  resumen: {
    label: 'Resumen',
    icon: 'summary',
    text: 'Lo que hay por atender y cómo va la ciudad.',
    Screen: Resumen,
  },
  pendientes: {
    title: 'Reportes pendientes',
    label: 'Pendientes',
    icon: 'list',
    text: 'Revisa cada reporte y decide si es real.',
    Screen: Pendientes,
    count: (data) => data.pending.length,
  },
  dron: {
    label: 'Imágenes de dron',
    short: 'Dron',
    icon: 'drone',
    text: 'Carga un vuelo y pasa a la lista de pendientes.',
    Screen: Dron,
  },
  zonas: {
    label: 'Zonas',
    icon: 'pin',
    text: 'Cuánta basura había en cada zona y cuánta queda.',
    Screen: Zonas,
  },
  codigos: {
    label: 'Códigos QR',
    short: 'QR',
    icon: 'qr',
    text: 'Genera e imprime los códigos de carnets y sacos.',
    Screen: Codigos,
  },
  precios: {
    label: 'Precios por kg',
    short: 'Precios',
    icon: 'price',
    text: 'Lo que recibe cada reciclador por kilo, según material y grado.',
    Screen: Precios,
  },
}

export default function Admin({ view }) {
  return (
    <Gestion base="admin" role="Administración" screens={screens} initialData={initialData} view={view} />
  )
}
