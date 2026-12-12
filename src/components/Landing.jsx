import { useEffect, useLayoutEffect, useRef } from 'react'
import './Landing.css'

// Piezas que entran cuando aparecen en pantalla
const REVEAL = [
  '.video-content',
  '.map-intro',
  '.map-stage',
  '.rewards-head',
  '.reward',
  '.reward-footer',
  '.join-head',
  '.join-card',
  '.news-head',
  '.news-stats li',
  '.news-featured',
  '.news-card',
].join(',')

const reducedMotion = () =>
  window.matchMedia('(prefers-reduced-motion: reduce)').matches

const currentHash = () => window.location.hash.slice(1)

export default function Landing({ children }) {
  const ref = useRef(null)

  // Al abrir con un enlace directo (por ejemplo #mapa) se empieza en esa sección
  useLayoutEffect(() => {
    window.history.scrollRestoration = 'manual'
    const target = currentHash() && document.getElementById(currentHash())
    if (target) target.scrollIntoView({ behavior: 'instant' })
    else window.scrollTo({ top: 0, behavior: 'instant' })
  }, [])

  // Enlaces del menú y dirección de la sección que se está viendo
  useEffect(() => {
    const root = ref.current
    const sections = [...root.querySelectorAll('section[id]')]

    const setHash = (id) => {
      if (id !== currentHash()) window.history.replaceState(null, '', `#${id}`)
    }

    const onClick = (e) => {
      if (e.ctrlKey || e.metaKey || e.shiftKey) return
      const a = e.target instanceof Element && e.target.closest('a[href^="#"]')
      const section = a && sections.find((s) => `#${s.id}` === a.getAttribute('href'))
      if (!section) return
      e.preventDefault()
      section.scrollIntoView({ behavior: reducedMotion() ? 'instant' : 'smooth' })
    }

    let timer
    const onScroll = () => {
      clearTimeout(timer)
      timer = setTimeout(() => {
        const middle = window.innerHeight / 2
        const seen = sections.findLast((s) => s.getBoundingClientRect().top <= middle)
        if (seen) setHash(seen.id)
      }, 150)
    }

    document.addEventListener('click', onClick)
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => {
      clearTimeout(timer)
      document.removeEventListener('click', onClick)
      window.removeEventListener('scroll', onScroll)
    }
  }, [])

  // Cada pieza aparece suavemente la primera vez que se ve
  useLayoutEffect(() => {
    if (reducedMotion()) return
    const root = ref.current

    const pieces = [...root.querySelectorAll(REVEAL)]
    pieces.forEach((el) => {
      const siblings = [...el.parentElement.children].filter((s) => s.matches(REVEAL))
      el.style.setProperty('--order', siblings.indexOf(el))
      el.dataset.motion = 'wait'
    })
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((e) => {
          if (!e.isIntersecting) return
          e.target.dataset.motion = 'in'
          observer.unobserve(e.target)
        })
      },
      { rootMargin: '0px 0px -3% 0px' },
    )
    pieces.forEach((el) => observer.observe(el))

    return () => {
      observer.disconnect()
      pieces.forEach((el) => delete el.dataset.motion)
    }
  }, [])

  return (
    <div ref={ref} className="landing">
      {children}
    </div>
  )
}
