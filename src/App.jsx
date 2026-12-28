import Navbar from './components/Navbar'
import Hero from './components/Hero'
import VideoSection from './components/VideoSection'
import MapSection from './components/MapSection'
import MamonalSection from './components/MamonalSection'
import RewardsSection from './components/RewardsSection'
import FooterNote from './components/FooterNote'
import FullPage from './components/FullPage'
import AccountPage from './components/AccountPage'
import { useCallback, useEffect, useState } from 'react'
import { salir, usuarioActual } from './data/cuentas'
import './App.css'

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

// Pantallas de cuenta: reemplazan a la landing mientras están abiertas
const accountViews = ['iniciar-sesion', 'registro', 'registro-reciclador', 'mi-cuenta']
const routeFromHash = () => window.location.hash.slice(1)

function resolveView(route, user) {
  if (!accountViews.includes(route)) return null
  if (user) return 'mi-cuenta'
  return route === 'mi-cuenta' ? 'iniciar-sesion' : route
}

export default function App() {
  const [active, setActive] = useState(0)
  const [route, setRoute] = useState(routeFromHash)
  const [user, setUser] = useState(usuarioActual)
  const view = resolveView(route, user)

  useEffect(() => {
    const onHash = () => setRoute(routeFromHash())
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])

  // Con sesión abierta, "registro" lleva a la cuenta; sin ella, la cuenta pide entrar
  useEffect(() => {
    if (view && view !== routeFromHash()) window.history.replaceState(null, '', `#${view}`)
  }, [view, route])

  const signOut = useCallback(() => {
    salir()
    setUser(null)
    setRoute('inicio')
    window.location.hash = 'inicio'
  }, [])

  return (
    <div className="app">
      <Navbar current={view ?? screens[active].ids[0]} user={user} />
      <main>
        {view ? (
          <AccountPage view={view} user={user} onUser={setUser} onSignOut={signOut} />
        ) : (
          <FullPage screens={screens} onChange={setActive} />
        )}
      </main>
    </div>
  )
}
