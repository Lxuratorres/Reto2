import { useState, useEffect, useLayoutEffect, useRef, useCallback } from 'react'
import './FullPage.css'

const DURATION = 800
const EASE = 'cubic-bezier(0.76, 0, 0.24, 1)'

// Las dos pantallas (la que sale y la que entra) viajan juntas dentro de un
// mismo carril. El carril se mueve con translateY, así que las pantallas
// siempre están pegadas: es imposible que aparezca un espacio entre ellas.

function indexFromHash(screens) {
  const id = window.location.hash.slice(1)
  const i = screens.findIndex((s) => s.ids.includes(id))
  return i >= 0 ? i : 0
}

export default function FullPage({ screens, onChange }) {
  const [{ index, from, dir }, setState] = useState(() => ({
    index: indexFromHash(screens),
    from: null,
    dir: 1,
  }))
  const indexRef = useRef(index)
  const lock = useRef(false)
  // Enlace pulsado durante una transición: se atiende al terminar
  const pending = useRef(null)
  const trackRef = useRef(null)

  const goTo = useCallback(
    (next) => {
      const cur = indexRef.current
      if (lock.current || next === cur || next < 0 || next >= screens.length) return
      lock.current = true
      indexRef.current = next
      setState({ index: next, from: cur, dir: next > cur ? 1 : -1 })
      window.history.replaceState(null, '', `#${screens[next].ids[0]}`)
    },
    [screens],
  )

  // Mueve el carril antes de que el navegador pinte, para que no haya saltos
  useLayoutEffect(() => {
    const track = trackRef.current
    if (!track || from === null) return
    // Bajando: [actual, siguiente] de 0 a -50 %. Subiendo: [anterior, actual] de -50 % a 0.
    const keyframes = dir > 0 ? ['0%', '-50%'] : ['-50%', '0%']
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    // La animación no escribe estilos en el carril: al cancelarla en la limpieza
    // vuelve solo a su sitio y la pantalla nueva nunca queda a media altura.
    const animation = track.animate(
      keyframes.map((y) => ({ transform: `translateY(${y})` })),
      { duration: reduced ? 0 : DURATION, easing: EASE, fill: 'both' },
    )
    animation.onfinish = () => {
      setState((s) => ({ ...s, from: null }))
      setTimeout(() => {
        lock.current = false
        const next = pending.current
        pending.current = null
        if (next !== null) goTo(next)
      }, 150)
    }
    return () => animation.cancel()
  }, [from, dir, goTo])

  // Al salir hacia una pantalla de cuenta no debe quedar un enlace en espera
  useEffect(
    () => () => {
      pending.current = null
    },
    [],
  )

  useEffect(() => {
    onChange?.(index)
  }, [index, onChange])

  useEffect(() => {
    // Pantalla visible (la que está entrando o ya quedó fija)
    const activeScreen = () =>
      document.querySelector(`.fullpage-screen[data-index="${indexRef.current}"]`)

    // Si la pantalla tiene más contenido que el alto de la ventana, primero se
    // recorre por dentro y solo al llegar al borde se pasa a la siguiente.
    const atEdge = (d) => {
      const el = activeScreen()
      if (!el) return true
      if (d > 0) return el.scrollTop + el.clientHeight >= el.scrollHeight - 2
      return el.scrollTop <= 2
    }

    const insideMap = (target) =>
      target instanceof Element && target.closest('.leaflet-container')

    // Un panel con scroll propio bajo el cursor se recorre antes de cambiar
    const panelMoves = (target, d) => {
      let el = target instanceof Element ? target : null
      while (el && !el.classList.contains('fullpage-screen')) {
        const sobra = el.scrollHeight - el.clientHeight
        if (sobra > 2 && /auto|scroll/.test(getComputedStyle(el).overflowY)) {
          if (d > 0 ? el.scrollTop < sobra - 2 : el.scrollTop > 2) return true
        }
        el = el.parentElement
      }
      return false
    }

    const onWheel = (e) => {
      if (insideMap(e.target) || Math.abs(e.deltaY) < 10) return
      const d = e.deltaY > 0 ? 1 : -1
      if (!lock.current && panelMoves(e.target, d)) return
      if (lock.current) {
        e.preventDefault()
        return
      }
      if (atEdge(d)) {
        e.preventDefault()
        goTo(indexRef.current + d)
      }
    }

    let touchY = null
    let touchEdge = { up: false, down: false }
    const onTouchStart = (e) => {
      if (insideMap(e.target)) {
        touchY = null
        return
      }
      touchY = e.touches[0].clientY
      touchEdge = {
        up: atEdge(-1) && !panelMoves(e.target, -1),
        down: atEdge(1) && !panelMoves(e.target, 1),
      }
    }
    const onTouchEnd = (e) => {
      if (touchY === null) return
      const dy = touchY - e.changedTouches[0].clientY
      touchY = null
      if (Math.abs(dy) < 60) return
      const d = dy > 0 ? 1 : -1
      if ((d > 0 && touchEdge.down) || (d < 0 && touchEdge.up)) {
        goTo(indexRef.current + d)
      }
    }

    const onKey = (e) => {
      const tag = e.target?.tagName
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return
      let d = 0
      if (e.key === 'ArrowDown' || e.key === 'PageDown') d = 1
      if (e.key === 'ArrowUp' || e.key === 'PageUp') d = -1
      if (d && atEdge(d)) {
        e.preventDefault()
        goTo(indexRef.current + d)
      }
    }

    // Los enlaces #ancla del menú y los botones llevan a su pantalla
    const onClick = (e) => {
      const a = e.target instanceof Element && e.target.closest('a[href^="#"]')
      // Con el dedo, el primer toque en un actor de la portada solo muestra su información
      if (!a || a.hasAttribute('data-primer-toque')) return
      const id = a.getAttribute('href').slice(1)
      const i = screens.findIndex((s) => s.ids.includes(id))
      if (i >= 0) {
        e.preventDefault()
        if (lock.current) pending.current = i
        else goTo(i)
      }
    }

    window.addEventListener('wheel', onWheel, { passive: false })
    window.addEventListener('touchstart', onTouchStart, { passive: true })
    window.addEventListener('touchend', onTouchEnd, { passive: true })
    window.addEventListener('keydown', onKey)
    document.addEventListener('click', onClick, true)
    return () => {
      window.removeEventListener('wheel', onWheel)
      window.removeEventListener('touchstart', onTouchStart)
      window.removeEventListener('touchend', onTouchEnd)
      window.removeEventListener('keydown', onKey)
      document.removeEventListener('click', onClick, true)
    }
  }, [goTo, screens])

  // Pantallas en el carril: una sola en reposo, dos durante la transición.
  // Cada una conserva su key, así la que sale no se vuelve a montar.
  let order = [index]
  if (from !== null) order = dir > 0 ? [from, index] : [index, from]

  return (
    <div className="fullpage">
      <div
        ref={trackRef}
        className={`fullpage-track ${from !== null ? 'is-moving' : ''}`}
      >
        {order.map((i) => (
          <div key={i} data-index={i} className="fullpage-screen">
            {screens[i].content}
          </div>
        ))}
      </div>
    </div>
  )
}
