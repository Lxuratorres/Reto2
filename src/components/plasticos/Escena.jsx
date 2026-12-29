import { useEffect, useLayoutEffect, useMemo, useRef } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import gsap from 'gsap'
import { HDRLoader } from 'three/examples/jsm/loaders/HDRLoader.js'
import { limpiar } from '../escenas/base'
import { envases } from '../escenas/envases'
import { crearAnillo } from './anillo'
import { crearCielo, crearManglar, crearMar, crearMurallas, MAR, SOL, texturaRuido } from './caribe'

const FOV = 28
const OJO = -0.7
const MEDIO = [1.95, 1.5]
// Lo que se refleja en el mar vive también en esta capa
const ESPEJO = 1
// 0 = todo, 1 = sin reflejo, 2 = vidrio más simple, 3 = menos resolución. Se recuerda entre visitas
let calidad = 0

// Se construye una vez y se reutiliza al volver a la pantalla
let hecho = null
const obtener = () => (hecho ??= construir())

// Prepara los materiales sin frenar la página. El vidrio y el reflejo dibujan en
// un lienzo aparte y necesitan su propia versión: se preparan las dos
async function preparar(gl, scene, camera) {
  const aparte = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType })
  const antes = gl.getRenderTarget()
  gl.setRenderTarget(aparte)
  const una = gl.compileAsync(scene, camera)
  gl.setRenderTarget(antes)
  const otra = gl.compileAsync(scene, camera)
  await Promise.all([una, otra])
  aparte.dispose()
}

function construir() {
  const comun = { uRuido: { value: texturaRuido() }, uMal: { value: 0 }, uT: { value: 0 }, uSol: { value: SOL } }
  const espejo = { uEspejo: { value: null }, uEspejoM: { value: new THREE.Matrix4() }, uHayEspejo: { value: 1 } }
  const anillo = crearAnillo()
  const manglar = crearManglar()
  const modelos = envases.map((crear) => {
    const g = new THREE.Group()
    g.add(crear())
    g.visible = false
    g.userData = { t: 0, lado: 1 }
    return g
  })
  const mundo = new THREE.Group()
  mundo.add(crearCielo(comun), crearMar({ ...comun, ...espejo }), crearMurallas(), manglar, anillo.grupo, ...modelos)

  const clave = new THREE.DirectionalLight('#fff1d8', 2.3)
  clave.position.set(-4, 4, 5)
  const contra = new THREE.DirectionalLight('#ffb23e', 5.5)
  contra.position.set(3.5, 2.2, -5)
  const lado = new THREE.DirectionalLight('#8fe6cf', 1.4)
  lado.position.set(-5, 0.5, -3)
  mundo.add(clave, contra, lado)
  for (const raiz of [anillo.grupo, clave, contra, lado, ...modelos]) raiz.traverse((o) => o.layers.enable(ESPEJO))
  return { mundo, comun, espejo, anillo, modelos, hoja: manglar.userData.hoja }
}

function Mundo({ tipo, dir, mal, marco, quieto, onListo }) {
  const { gl, scene, camera, size } = useThree()
  const setDpr = useThree((s) => s.setDpr)
  const e = useMemo(obtener, [])
  const mano = useRef({ giro: -0.35, vel: 0, inclina: 0, libre: 0, x: 0, y: 0, cx: 0, listo: false })

  // Libera la tarjeta gráfica; los modelos quedan listos para la próxima visita
  useEffect(() => () => {
    limpiar(e.mundo)
    e.comun.uRuido.value.dispose()
  }, [e])

  /* ---------- Encuadre: el envase queda centrado en «marco» ---------- */
  const encuadre = useRef({ d: 10 })
  useLayoutEffect(() => {
    const medir = () => {
      const c = gl.domElement.getBoundingClientRect()
      const s = marco.current.getBoundingClientRect()
      const px = Math.min(s.width / 2 / MEDIO[0], s.height / 2 / MEDIO[1])
      const d = size.height / 2 / (px * Math.tan((FOV * Math.PI) / 360))
      camera.manual = true
      camera.fov = FOV
      camera.near = 0.5
      camera.far = 260
      camera.rotation.set(0, 0, 0)
      camera.position.set(0, OJO, d)
      const x = c.left + c.width / 2 - (s.left + s.width / 2)
      const y = c.top + c.height / 2 - (s.top + s.height / 2) + OJO * px
      camera.setViewOffset(size.width, size.height, x, y, size.width, size.height)
      encuadre.current.d = d
    }
    medir()
    const ro = new ResizeObserver(medir)
    ro.observe(marco.current)
    return () => ro.disconnect()
  }, [camera, gl, marco, size])

  /* ---------- Luz real de atardecer y niebla ---------- */
  useEffect(() => {
    let fuera = false
    let mapa
    gl.debug.checkShaderErrors = import.meta.env.DEV
    scene.fog = new THREE.Fog('#d9b06a', 13, 62)
    new HDRLoader().loadAsync(window.innerWidth < 900 ? '/plasticos/luz-movil.hdr' : '/plasticos/luz.hdr').then((hdr) => {
      const pm = new THREE.PMREMGenerator(gl)
      if (!fuera) {
        mapa = pm.fromEquirectangular(hdr)
        scene.environment = mapa.texture
        scene.environmentIntensity = 0.75
        scene.environmentRotation.y = 2.4
      }
      hdr.dispose()
      pm.dispose()
    }).catch((err) => console.warn('Sin luz de entorno:', err)).then(async () => {
      if (fuera) return
      // Primero lo que se va a ver; los demás envases se preparan después, sin espera
      const otros = e.modelos.filter((m) => m.userData.t < 1)
      e.mundo.remove(...otros)
      const lista = preparar(gl, scene, camera)
      e.mundo.add(...otros)
      await lista
      if (fuera) return
      mano.current.listo = true
      onListo()
      setTimeout(() => !fuera && preparar(gl, scene, camera), 700)
    })
    return () => {
      fuera = true
      scene.environment = null
      mapa?.dispose()
    }
  }, [camera, e, gl, onListo, scene])

  /* ---------- Cambios con GSAP ---------- */
  const primero = useRef(true)
  useEffect(() => {
    const ya = primero.current || quieto
    primero.current = false
    e.modelos.forEach((m, i) => {
      const entra = i === tipo
      if (!entra && m.userData.t === 0) return
      m.userData.lado = entra ? dir : -dir
      gsap.to(m.userData, { t: entra ? 1 : 0, duration: ya ? 0 : entra ? 1.05 : 0.7, ease: entra ? 'power3.out' : 'power2.in', overwrite: true })
    })
    if (!ya) Object.assign(mano.current, { giro: -0.3, vel: 0, libre: 0 })
  }, [dir, e, quieto, tipo])

  const inicio = useRef(true)
  useEffect(() => {
    gsap.to(e.comun.uMal, { value: mal ? 1 : 0, duration: inicio.current || quieto ? 0 : 1.9, ease: 'power2.inOut', overwrite: true })
    inicio.current = false
  }, [e, mal, quieto])
  useEffect(() => () => gsap.killTweensOf([e.comun.uMal, ...e.modelos.map((m) => m.userData)]), [e])

  /* ---------- Arrastre con inercia ---------- */
  useEffect(() => {
    const el = gl.domElement
    const m = mano.current
    let dedo = null
    const abajo = (ev) => {
      if (ev.button) return
      dedo = { id: ev.pointerId, x: ev.clientX, y: ev.clientY }
      el.setPointerCapture(ev.pointerId)
      el.style.cursor = 'grabbing'
    }
    const mueve = (ev) => {
      if (!dedo || dedo.id !== ev.pointerId) return
      const dx = (ev.clientX - dedo.x) * 0.01
      m.giro += dx
      m.vel = dx * 60
      m.inclina = THREE.MathUtils.clamp(m.inclina + (ev.clientY - dedo.y) * 0.004, -0.3, 0.4)
      m.libre = Infinity
      Object.assign(dedo, { x: ev.clientX, y: ev.clientY })
    }
    const arriba = () => {
      if (dedo && m.libre) m.libre = 3
      dedo = null
      el.style.cursor = 'grab'
    }
    const cursor = (ev) => {
      if (ev.pointerType === 'mouse') m.x = ev.clientX / window.innerWidth - 0.5
    }
    el.style.cursor = 'grab'
    el.addEventListener('pointerdown', abajo)
    el.addEventListener('pointermove', mueve)
    el.addEventListener('pointerup', arriba)
    el.addEventListener('pointercancel', arriba)
    if (!quieto) window.addEventListener('pointermove', cursor, { passive: true })
    return () => {
      el.removeEventListener('pointerdown', abajo)
      el.removeEventListener('pointermove', mueve)
      el.removeEventListener('pointerup', arriba)
      el.removeEventListener('pointercancel', arriba)
      window.removeEventListener('pointermove', cursor)
    }
  }, [gl, quieto])

  /* ---------- Reflejo en el mar ---------- */
  const salida = useMemo(() => {
    const agua = new THREE.WebGLRenderTarget(8, 8, { type: THREE.HalfFloatType })
    const ojo = new THREE.PerspectiveCamera()
    ojo.layers.set(ESPEJO)
    return { agua, ojo, n: 0 }
  }, [])
  useEffect(() => () => salida.agua.dispose(), [salida])
  useEffect(() => {
    const r = gl.getPixelRatio() / 3
    salida.agua.setSize(Math.ceil(size.width * r), Math.ceil(size.height * r))
  })

  function reflejar() {
    const { agua, ojo } = salida
    ojo.position.copy(camera.position)
    ojo.position.y = 2 * MAR - camera.position.y
    ojo.updateMatrixWorld()
    ojo.projectionMatrix.copy(camera.projectionMatrix)
    ojo.projectionMatrix.elements[9] *= -1
    ojo.projectionMatrixInverse.copy(ojo.projectionMatrix).invert()
    e.espejo.uEspejoM.value.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(ojo.projectionMatrix).multiply(ojo.matrixWorldInverse)
    gl.setRenderTarget(agua)
    gl.setClearColor(0x000000, 0)
    gl.clear()
    gl.render(scene, ojo)
    gl.setRenderTarget(null)
    e.espejo.uEspejo.value = agua.texture
  }

  const ritmo = useRef({ n: 0, s: 0, malos: 0 })
  const tinte = useMemo(() => [new THREE.Color('#ffffff'), new THREE.Color('#a08a4a'), new THREE.Color('#d9b06a'), new THREE.Color('#8f6a2c')], [])
  useFrame((estado, dt) => {
    const m = mano.current
    if (!m.listo) return
    const paso = Math.min(dt, 0.05)
    const t = quieto ? 3 : (e.comun.uT.value += paso)
    const k = e.comun.uMal.value

    // Giro libre con inercia y regreso suave de la etiqueta al frente
    if (m.libre > 0) {
      if (m.libre !== Infinity) {
        m.libre -= paso
        m.giro += m.vel * paso
        m.vel *= Math.exp(-paso * 2.6)
      }
    } else {
      if (!quieto) {
        const frente = Math.round(m.giro / (Math.PI * 2)) * Math.PI * 2 + Math.sin(t * 0.5) * 0.36
        m.giro += (frente - m.giro) * (1 - Math.exp(-paso * 1.5))
      }
      m.inclina *= Math.exp(-paso * 1.5)
    }
    e.modelos.forEach((g) => {
      const { t: v, lado } = g.userData
      g.visible = v > 0.004
      if (!g.visible) return
      const w = 1 - v
      g.position.set(w * 3.4 * lado, w * 0.5 + (quieto ? 0 : Math.sin(t * 0.9) * 0.03 * v), -w * 3)
      g.scale.setScalar(0.25 + 0.75 * v)
      g.rotation.set(0.05 + m.inclina, m.giro + w * 3 * lado, -0.07)
    })
    e.anillo.mover(t, k)
    e.hoja.color.lerpColors(tinte[0], tinte[1], k)
    scene.fog.color.lerpColors(tinte[2], tinte[3], k)

    m.cx += (m.x - m.cx) * (1 - Math.exp(-paso * 2.5))
    camera.position.x = m.cx * 0.35
    camera.updateMatrixWorld()

    // El reflejo se renueva un cuadro sí y otro no: no se nota y pesa la mitad
    e.espejo.uHayEspejo.value = calidad < 1 ? 1 : 0
    if (calidad < 1 && salida.n++ % 2 === 0) reflejar()
    gl.transmissionResolutionScale = calidad < 2 ? 0.6 : 0.35
    gl.render(scene, camera)

    // Si el equipo no alcanza, primero se quitan efectos y al final resolución
    const r = ritmo.current
    // Una pausa larga (cambiar de pestaña) no cuenta como lentitud
    if (dt > 0.4) return
    r.n++
    r.s += dt
    if (r.s > 1.5) {
      const fps = r.n / r.s
      gl.domElement.dataset.fps = Math.round(fps)
      gl.domElement.dataset.calidad = calidad
      r.malos = fps < 38 ? r.malos + 1 : 0
      if (r.malos > 1 && calidad < 3) {
        calidad++
        r.malos = 0
        if (calidad === 3) setDpr(Math.max(1, gl.getPixelRatio() * 0.7))
      }
      r.n = r.s = 0
    }
  }, 1)

  return <primitive object={e.mundo} />
}

export default function Escena(props) {
  return (
    <Canvas
      dpr={calidad > 2 ? [1, 1.4] : [1, 2]}
      gl={{ antialias: true, powerPreference: 'high-performance', toneMappingExposure: 1.02 }}
      camera={{ fov: FOV }}
      aria-hidden="true"
    >
      <Mundo {...props} />
    </Canvas>
  )
}
