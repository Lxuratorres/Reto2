import Navbar from './components/Navbar'
import Hero from './components/Hero'
import VideoSection from './components/VideoSection'
import MapSection from './components/MapSection'
import MamonalSection from './components/MamonalSection'
import RewardsSection from './components/RewardsSection'
import FooterNote from './components/FooterNote'
import FullPage from './components/FullPage'
import Centro from './components/Centro'
import CentroRegistro from './components/CentroRegistro'
import Lote from './components/Lote'
import Acopio from './components/acopio/Acopio'
import Admin from './components/admin/Admin'
import Alcaldia from './components/alcaldia/Alcaldia'
import AuthPage from './components/AuthPage'
import Comunidad from './components/comunidad/Comunidad'
import Empresa from './components/empresa/Empresa'
import Reciclador from './components/reciclador/Reciclador'
import Transformadora from './components/transformadora/Transformadora'
import { getSession } from './components/panel/session'
import { useEffect, useState } from 'react'
import './App.css'

// Recorrido principal: una pantalla por sección
const screens = [
  { ids: ['inicio'], content: <Hero /> },
  { ids: ['como-funciona'], content: <VideoSection /> },
  { ids: ['mapa'], content: <MapSection /> },
  { ids: ['mamonal'], content: <MamonalSection /> },
  {
    ids: ['premios'],
    content: (
      <>
        <RewardsSection />
        <FooterNote />
      </>
    ),
  },
]

// Pantallas aparte del recorrido principal: #login y #registro
const authModes = ['login', 'registro']

// Vistas que piden haber pasado por el login. Ejemplos: #comunidad/reportar, #admin/pendientes
const privatePages = ['comunidad', 'empresa', 'transformadora', 'alcaldia', 'acopio', 'admin', 'reciclador']

function readHash() {
  const [page, view] = window.location.hash.slice(1).split('/')
  if (privatePages.includes(page)) {
    if (getSession()?.role === page) return { page, view }
    window.history.replaceState(null, '', '#login')
    return { page: 'login' }
  }
  // Sin sesión: historial del QR de un lote, ficha verificable de un centro e inscripción de centros
  if (['lote', 'centro', 'registro-centro'].includes(page)) return { page, view }
  return authModes.includes(page) ? { page, view } : { page: 'inicio' }
}

export default function App() {
  const [{ page, view }, setRoute] = useState(readHash)
  const [active, setActive] = useState(0)

  useEffect(() => {
    const onHash = () => setRoute(readHash())
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])

  if (page === 'comunidad') return <Comunidad view={view} />
  if (page === 'empresa') return <Empresa view={view} />
  if (page === 'transformadora') return <Transformadora view={view} />
  if (page === 'alcaldia') return <Alcaldia view={view} />
  if (page === 'acopio') return <Acopio view={view} />
  if (page === 'admin') return <Admin view={view} />
  if (page === 'lote') return <Lote code={view} />
  if (page === 'reciclador') return <Reciclador view={view} />
  if (page === 'centro') return <Centro key={view} code={view} />
  if (page === 'registro-centro') return <CentroRegistro />
  if (page !== 'inicio') return <AuthPage key={page} mode={page} view={view} />

  return (
    <div className="app">
      <Navbar current={screens[active].ids[0]} user={getSession()} />
      <main>
        <FullPage screens={screens} onChange={setActive} />
      </main>
    </div>
  )
}
