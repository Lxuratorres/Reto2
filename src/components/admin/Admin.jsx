import { useEffect, useState } from 'react'
import { initialData } from '../../data/admin'
import { loadSupplies, loadTerritory } from '../../data/territorioApi'
import { Cargando } from '../Avisos'
import Gestion from '../panel/Gestion'
import { loadCenters } from '../../data/centrosApi'
import Centros from './Centros'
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
  centros: {
    title: 'Centros de aprovechamiento',
    label: 'Centros',
    icon: 'shield',
    text: 'Revisa los documentos y decide quién puede operar.',
    Screen: Centros,
    count: (data) => data.centers.filter((c) => c.estado === 'pendiente').length,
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
  // Todo viene del backend: zonas, pendientes, conteos, vuelos, códigos QR y precios.
  const [data, setData] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    Promise.all([loadTerritory(), loadSupplies(), loadCenters()])
      .then(([territory, supplies, centers]) => setData({ ...initialData, ...territory, ...supplies, centers }))
      .catch((e) => setError(e.message))
  }, [])

  if (error) {
    return (
      <p className="com-error" role="alert" style={{ padding: 24 }}>
        No pudimos cargar el panel: {error}
      </p>
    )
  }
  if (!data) return <Cargando>Cargando el panel…</Cargando>
  return <Gestion base="admin" role="Administración" screens={screens} initialData={data} view={view} />
}
