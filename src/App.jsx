import Navbar from './components/Navbar'
import Hero from './components/Hero'
import VideoSection from './components/VideoSection'
import PlasticsSection from './components/PlasticsSection'
import ActorsSection from './components/ActorsSection'
import MapSection from './components/MapSection'
import MamonalSection from './components/MamonalSection'
import RewardsSection from './components/RewardsSection'
import FooterNote from './components/FooterNote'
import FullPage from './components/FullPage'
import { getSession } from './components/panel/session'
import { lazy, Suspense, useEffect, useState } from 'react'
import AvisoMedicion from './components/AvisoMedicion'
import Avisos, { Cargando } from './components/Avisos'
import { contarVista } from './utils/medicion'
import './App.css'

// Los paneles se descargan solo cuando alguien entra a ellos
const Centro = lazy(() => import('./components/Centro'))
const CentroRegistro = lazy(() => import('./components/CentroRegistro'))
const Lote = lazy(() => import('./components/Lote'))
const Acopio = lazy(() => import('./components/acopio/Acopio'))
const Admin = lazy(() => import('./components/admin/Admin'))
const Alcaldia = lazy(() => import('./components/alcaldia/Alcaldia'))
const AuthPage = lazy(() => import('./components/AuthPage'))
const Comunidad = lazy(() => import('./components/comunidad/Comunidad'))
const Empresa = lazy(() => import('./components/empresa/Empresa'))
const Reciclador = lazy(() => import('./components/reciclador/Reciclador'))
const Transformadora = lazy(() => import('./components/transformadora/Transformadora'))

// Recorrido principal: una pantalla por sección
const screens = [
  { ids: ['inicio'], content: <Hero /> },
  { ids: ['como-funciona'], content: <VideoSection /> },
  { ids: ['plasticos'], content: <PlasticsSection /> },
  { ids: ['actores'], content: <ActorsSection /> },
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

function Pantalla({ page, view }) {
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
  return <AuthPage key={page} mode={page} view={view} />
}

export default function App() {
  const [{ page, view }, setRoute] = useState(readHash)
  const [active, setActive] = useState(0)
  const seccion = page === 'inicio' ? screens[active].ids[0] : page

  // Solo se cuenta el nombre de la pantalla, nunca códigos ni datos de la persona
  useEffect(() => {
    const espera = setTimeout(() => contarVista(seccion), 900)
    return () => clearTimeout(espera)
  }, [seccion])

  useEffect(() => {
    const onHash = () => setRoute(readHash())
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])

  if (page !== 'inicio')
    return (
      <>
        <Suspense fallback={<Cargando />}>
          <Pantalla page={page} view={view} />
        </Suspense>
        <AvisoMedicion />
        <Avisos />
      </>
    )

  return (
    <div className="app">
      <Navbar current={screens[active].ids[0]} user={getSession()} />
      <main>
        <FullPage screens={screens} onChange={setActive} />
      </main>
      <AvisoMedicion />
    </div>
  )
}
