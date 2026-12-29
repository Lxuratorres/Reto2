import * as THREE from 'three'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import { ligero, modesto } from '../../utils/equipo'
import { exigirTarjeta, vigilar } from '../../utils/ritmo'

const FOV = 28

// Interpola secciones [y, rx, rz, n, ox] sin pasarse de los valores dados
function seccion(ss, f) {
  const i = Math.min(ss.length - 2, Math.max(0, Math.floor(f)))
  const t = f - i
  const [a, b] = [ss[i], ss[i + 1]]
  const [antes, despues] = [ss[i - 1] || a, ss[i + 2] || b]
  const pend = (p, q) => (p * q <= 0 ? 0 : (2 * p * q) / (p + q))
  return a.map((_, k) => {
    const d = b[k] - a[k]
    const m0 = pend(a[k] - antes[k], d)
    const m1 = pend(d, despues[k] - b[k])
    const t2 = t * t
    const t3 = t2 * t
    return a[k] * (2 * t3 - 3 * t2 + 1) + m0 * (t3 - 2 * t2 + t) + b[k] * (3 * t2 - 2 * t3) + m1 * (t3 - t2)
  })
}

// Cuerpo hecho de secciones apiladas. Con un rango u/v sale solo un trozo de su
// piel (así las etiquetas calzan con la forma del envase).
export function cuerpo(secciones, { seg = 72, pasos = 7, u0 = 0, u1 = 1, v0 = 0, v1, fuera = 0, arruga } = {}) {
  const ss = secciones.map(([y, rx, rz = rx, n = 2, ox = 0]) => [y, rx, rz, n, ox])
  const fin = v1 ?? ss.length - 1
  const filas = Math.max(2, Math.ceil((fin - v0) * pasos))
  const pos = []
  const uv = []
  const idx = []
  let ancho = 0
  for (let i = 0; i <= filas; i++) {
    const [y, rx, rz, n, ox] = seccion(ss, v0 + ((fin - v0) * i) / filas)
    const arco = [0]
    for (let j = 0; j <= seg; j++) {
      const u = u0 + ((u1 - u0) * j) / seg
      const a = u * Math.PI * 2
      const c = Math.cos(a)
      const s = Math.sin(a)
      const k = 1 + (arruga ? arruga(u, y) : 0)
      const px = Math.sign(c) * Math.abs(c) ** (2 / n)
      const pz = Math.sign(s) * Math.abs(s) ** (2 / n)
      pos.push(ox + px * (rx * k + fuera), y, pz * (rz * k + fuera))
      const m = pos.length
      if (j) arco.push(arco[j - 1] + Math.hypot(pos[m - 3] - pos[m - 6], pos[m - 1] - pos[m - 4]))
      if (i < filas && j < seg) {
        const p = i * (seg + 1) + j
        idx.push(p, p + seg + 1, p + 1, p + 1, p + seg + 1, p + seg + 2)
      }
    }
    // Se reparte por longitud real para que los dibujos no se estiren
    for (const l of arco) uv.push(1 - l / (arco[seg] || 1), i / filas)
    ancho = Math.max(ancho, arco[seg])
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  g.setIndex(idx)
  g.userData.proporcion = ancho / Math.abs(pos[pos.length - 2] - pos[1])
  g.computeVertexNormals()
  // Une la costura para que no se vea una línea
  if (u1 - u0 === 1) {
    const N = g.attributes.normal
    const a = new THREE.Vector3()
    const b = new THREE.Vector3()
    for (let i = 0; i <= filas; i++) {
      const p = i * (seg + 1)
      a.fromBufferAttribute(N, p).add(b.fromBufferAttribute(N, p + seg)).normalize()
      N.setXYZ(p, a.x, a.y, a.z)
      N.setXYZ(p + seg, a.x, a.y, a.z)
    }
  }
  return g
}

export const malla = (geo, mat, x = 0, y = 0, z = 0) => {
  const m = new THREE.Mesh(geo, mat)
  m.position.set(x, y, z)
  return m
}

// Números repetibles: la escena sale igual en cada visita
export function azar(semilla) {
  let s = semilla
  return () => {
    s = (s * 16807) % 2147483647
    return s / 2147483647
  }
}

export function limpiar(raiz) {
  raiz.traverse((o) => {
    o.geometry?.dispose()
    for (const m of [o.material].flat()) {
      if (!m) continue
      for (const v of Object.values(m)) if (v?.isTexture) v.dispose()
      m.dispose()
    }
    if (o.isInstancedMesh) o.dispose()
  })
}

// Lienzo común: la escena se centra en «marco» y se ajusta a su tamaño
export function crearLienzo({ canvas, marco, medio, altura = 0, cuadro, arrastrar, onLento }) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance', failIfMajorPerformanceCaveat: true })
  exigirTarjeta(renderer)
  const denso = modesto ? 1.1 : ligero ? 1.5 : 1.75
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, denso))
  renderer.toneMapping = THREE.NeutralToneMapping
  const escena = new THREE.Scene()
  const camara = new THREE.PerspectiveCamera(FOV, 1, 0.1, 80)
  const pm = new THREE.PMREMGenerator(renderer)
  const sala = new RoomEnvironment()
  const entorno = pm.fromScene(sala, 0.04)
  escena.environment = entorno.texture
  sala.dispose()
  pm.dispose()

  function medir() {
    const caja = canvas.parentElement
    const c = caja.getBoundingClientRect()
    const s = marco.getBoundingClientRect()
    const w = Math.max(1, caja.clientWidth)
    const h = Math.max(1, caja.clientHeight)
    renderer.setSize(w, h, false)
    camara.aspect = w / h
    const px = Math.min(s.width / 2 / medio[0], s.height / 2 / medio[1])
    const d = h / 2 / (px * Math.tan((FOV * Math.PI) / 360))
    camara.position.set(0, Math.sin(altura) * d, Math.cos(altura) * d)
    camara.lookAt(0, 0, 0)
    camara.setViewOffset(w, h, c.left + c.width / 2 - (s.left + s.width / 2), c.top + c.height / 2 - (s.top + s.height / 2), w, h)
  }

  let dedo = null
  const abajo = (e) => {
    if (e.button) return
    dedo = { id: e.pointerId, x: e.clientX, y: e.clientY, total: 0 }
    canvas.setPointerCapture(e.pointerId)
    canvas.style.cursor = 'grabbing'
  }
  const mueve = (e) => {
    if (!dedo || dedo.id !== e.pointerId) return
    const dx = e.clientX - dedo.x
    dedo.total += dx
    arrastrar({ dx, dy: e.clientY - dedo.y })
    dedo.x = e.clientX
    dedo.y = e.clientY
  }
  const arriba = (e) => {
    if (!dedo || dedo.id !== e.pointerId) return
    const { total } = dedo
    dedo = null
    canvas.style.cursor = 'grab'
    arrastrar({ fin: true, total, x: e.clientX, y: e.clientY })
  }
  canvas.addEventListener('pointerdown', abajo)
  canvas.addEventListener('pointermove', mueve)
  canvas.addEventListener('pointerup', arriba)
  canvas.addEventListener('pointercancel', arriba)
  canvas.style.cursor = 'grab'

  const ro = new ResizeObserver(medir)
  let raf = 0
  let antes = 0
  const nitidez = (k) => () => {
    renderer.setPixelRatio(Math.max(0.75, renderer.getPixelRatio() * k))
    medir()
  }
  const sinSombras = () => {
    renderer.shadowMap.enabled = false
    escena.traverse((o) => o.isLight && (o.castShadow = false))
  }
  const ritmo = vigilar({ limite: modesto ? 0.045 : 0.027, rebajas: [nitidez(0.8), sinSombras, nitidez(0.7)], rendirse: () => onLento?.() })
  const paso = (ahora) => {
    raf = requestAnimationFrame(paso)
    // En equipos modestos basta con 30 cuadros por segundo
    if (modesto && ahora - antes < 28) return
    if (antes) ritmo((ahora - antes) / 1000)
    const dt = Math.min(0.05, (ahora - (antes || ahora)) / 1000)
    antes = ahora
    cuadro(dt, ahora / 1000)
    renderer.render(escena, camara)
  }

  return {
    renderer,
    escena,
    camara,
    empezar() {
      ro.observe(canvas.parentElement)
      ro.observe(marco)
      medir()
      raf = requestAnimationFrame(paso)
    },
    cerrar() {
      cancelAnimationFrame(raf)
      ro.disconnect()
      canvas.removeEventListener('pointerdown', abajo)
      canvas.removeEventListener('pointermove', mueve)
      canvas.removeEventListener('pointerup', arriba)
      canvas.removeEventListener('pointercancel', arriba)
      limpiar(escena)
      entorno.dispose()
      renderer.dispose()
    },
  }
}
