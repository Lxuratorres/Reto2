import { loadTransformadora } from '../../data/transformadoraApi'
import Gestion, { Remoto } from '../panel/Gestion'
import Compras from './Compras'
import Lotes from './Lotes'
import Pedir from './Pedir'
import Resumen from './Resumen'
import './Transformadora.css'

const screens = {
  resumen: {
    label: 'Resumen',
    icon: 'summary',
    text: 'Tus compras de material recuperado en Cartagena.',
    Screen: Resumen,
  },
  lotes: {
    label: 'Lotes disponibles',
    short: 'Lotes',
    icon: 'box',
    text: 'Material ya pesado y verificado. Sabes de dónde viene cada lote.',
    Screen: Lotes,
  },
  pedir: {
    label: 'Hacer pedido',
    short: 'Pedir',
    icon: 'plus',
    text: 'Dile al centro de acopio qué material necesitas y para cuándo.',
    Screen: Pedir,
  },
  compras: {
    label: 'Mis compras',
    short: 'Compras',
    icon: 'truck',
    text: 'Sigue cada pedido y confirma lo que llega a tu planta.',
    Screen: Compras,
    count: (data) => data.orders.filter((o) => o.state === 'vendido').length,
  },
}

export default function Transformadora({ view }) {
  return (
    <Remoto load={loadTransformadora}>
      {(data) => (
        <Gestion
          base="transformadora"
          role="Transformadora"
          screens={screens}
          initialData={data}
          view={view}
          reload={loadTransformadora}
        />
      )}
    </Remoto>
  )
}
