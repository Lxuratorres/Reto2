import Navbar from './components/Navbar'
import Hero from './components/Hero'
import VideoSection from './components/VideoSection'
import MapSection from './components/MapSection'
import InsightsSection from './components/InsightsSection'
import WasteSection from './components/WasteSection'
import RewardsSection from './components/RewardsSection'
import FooterNote from './components/FooterNote'
import './App.css'

export default function App() {
  return (
    <div className="app">
      <Navbar />
      <main>
        <Hero />
        <VideoSection />
        <MapSection />
        <InsightsSection />
        <WasteSection />
        <RewardsSection />
      </main>
      <FooterNote />
    </div>
  )
}
