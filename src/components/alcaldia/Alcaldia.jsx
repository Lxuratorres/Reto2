import { loadAlcaldia } from '../../data/alcaldiaApi'
import Gestion, { Remoto } from '../panel/Gestion'
import Empresas from './Empresas'
import Reportes from './Reportes'
import Resumen from './Resumen'
import Zonas from './Zonas'
import './Alcaldia.css'

// La Alcaldía solo consulta: ninguna pantalla cambia datos
const screens = {
  resumen: {
    label: 'Resumen',
    icon: 'summary',
    text: 'Cómo avanza la recuperación de plástico en Cartagena.',
    Screen: Resumen,
  },
  zonas: {
    label: 'Zonas',
    icon: 'pin',
    text: 'Cuánta basura había en cada zona y cuánta queda.',
    Screen: Zonas,
  },
  empresas: {
    label: 'Empresas',
    title: 'Empresas vinculadas',
    icon: 'building',
    text: 'Quiénes aportan y qué han recibido los recicladores.',
    Screen: Empresas,
  },
  reportes: {
    label: 'Reportes',
    icon: 'list',
    text: 'Lo que la comunidad ha reportado y lo que se pudo confirmar.',
    Screen: Reportes,
  },
}

export default function Alcaldia({ view }) {
  return (
    <Remoto load={loadAlcaldia}>
      {(data) => <Gestion base="alcaldia" role="Alcaldía" screens={screens} initialData={data} view={view} />}
    </Remoto>
  )
}
