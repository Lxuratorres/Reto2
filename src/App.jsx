import Navbar from './components/Navbar'
import Hero from './components/Hero'
import VideoSection from './components/VideoSection'
import MapSection from './components/MapSection'
import InsightsSection from './components/InsightsSection'
import WasteSection from './components/WasteSection'
import RewardsSection from './components/RewardsSection'
import FooterNote from './components/FooterNote'
import FullPage from './components/FullPage'
import { useState } from 'react'
import './App.css'

const screens = [
  { ids: ['inicio'], content: <Hero /> },
  { ids: ['como-funciona'], content: <VideoSection /> },
  { ids: ['mapa'], content: <MapSection /> },
  { ids: ['impacto'], content: <InsightsSection /> },
  { ids: ['residuos'], content: <WasteSection /> },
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

export default function App() {
  const [active, setActive] = useState(0)

  return (
    <div className="app">
      <Navbar solid={active > 0} />
      <main>
        <FullPage screens={screens} onChange={setActive} />
      </main>
    </div>
  )
}
