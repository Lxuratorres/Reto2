import { loadEmpresa } from '../../data/empresaApi'
import Gestion, { Remoto } from '../panel/Gestion'
import Beneficios from './Beneficios'
import Material from './Material'
import Resumen from './Resumen'
import Retos from './Retos'
import './Empresa.css'

const screens = {
  resumen: {
    label: 'Resumen',
    icon: 'summary',
    text: 'Lo que tu aporte ha logrado esta semana.',
    Screen: Resumen,
  },
  beneficios: {
    label: 'Beneficios',
    icon: 'gift',
    text: 'Crea premios para quienes reciclan y mira cuántos se han entregado.',
    Screen: Beneficios,
  },
  material: {
    label: 'Material listo',
    short: 'Material',
    icon: 'box',
    text: 'Publica tu plástico y los recicladores van por él. No necesitas camión.',
    Screen: Material,
  },
  retos: {
    label: 'Retos colectivos',
    short: 'Retos',
    icon: 'trophy',
    text: 'Metas de reciclaje para grupos, con un premio al cumplirlas.',
    Screen: Retos,
  },
}

export default function Empresa({ view }) {
  return (
    <Remoto load={loadEmpresa}>
      {(data) => (
        <Gestion base="empresa" role="Empresa aliada" screens={screens} initialData={data} view={view} reload={loadEmpresa} />
      )}
    </Remoto>
  )
}
