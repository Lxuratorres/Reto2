import Navbar from './components/Navbar'
import Hero from './components/Hero'
import VideoSection from './components/VideoSection'
import MapSection from './components/MapSection'
import RewardsSection from './components/RewardsSection'
import StepsSection from './components/StepsSection'
import NewsSection from './components/NewsSection'
import Footer from './components/Footer'
import Landing from './components/Landing'
import AuthPage from './components/AuthPage'
import { useEffect, useState } from 'react'
import './App.css'

// Pantallas aparte del recorrido principal: #login y #registro
const authModes = ['login', 'registro']
const authFromHash = () => authModes.find((m) => window.location.hash === `#${m}`)

export default function App() {
  const [auth, setAuth] = useState(authFromHash)

  useEffect(() => {
    const onHash = () => setAuth(authFromHash())
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])

  if (auth) return <AuthPage key={auth} mode={auth} />

  return (
    <div className="app">
      <Navbar />
      <main>
        <Landing>
          <Hero />
          <VideoSection />
          <MapSection />
          <RewardsSection />
          <StepsSection />
          <div className="closing">
            <NewsSection />
            <Footer />
          </div>
        </Landing>
      </main>
    </div>
  )
}
