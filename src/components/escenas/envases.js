import * as THREE from 'three'
import { cuerpo, malla, azar } from './base'

const plastico = (color, extra) =>
  new THREE.MeshPhysicalMaterial({ color, roughness: 0.38, clearcoat: 0.5, clearcoatRoughness: 0.3, ...extra })

// Etiqueta con el triángulo de reciclaje, el número y la sigla
function etiqueta(code, sigla, fondo, tinta) {
  const c = document.createElement('canvas')
  c.width = 1024
  c.height = 640
  const g = c.getContext('2d')
  g.fillStyle = fondo
  g.fillRect(0, 0, 1024, 640)
  g.strokeStyle = g.fillStyle = tinta
  g.lineJoin = g.lineCap = 'round'
  // Tres flechas que se persiguen alrededor del número
  const P = [0, 1, 2].map((i) => {
    const a = -Math.PI / 2 + (i * Math.PI * 2) / 3
    return [512 + Math.cos(a) * 235, 290 + Math.sin(a) * 235]
  })
  g.lineWidth = 30
  P.forEach((p, i) => {
    const q = P[(i + 1) % 3]
    const en = (t) => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]
    const [a, b] = [en(0.1), en(0.74)]
    g.beginPath()
    g.moveTo(...a)
    g.lineTo(...b)
    g.stroke()
    const ang = Math.atan2(q[1] - p[1], q[0] - p[0])
    const [x, y] = en(0.93)
    g.beginPath()
    g.moveTo(x, y)
    for (const l of [2.45, -2.45]) g.lineTo(x + Math.cos(ang + l) * 72, y + Math.sin(ang + l) * 72)
    g.fill()
  })
  g.textAlign = 'center'
  g.font = '700 210px Montserrat, sans-serif'
  g.fillText(code, 512, 372)
  g.font = '700 112px Montserrat, sans-serif'
  g.fillText(sigla, 512, 566)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 16
  return new THREE.MeshPhysicalMaterial({ map: t, roughness: 0.5, clearcoat: 0.3, side: THREE.DoubleSide })
}

// Pega la etiqueta centrada y completa; el fondo se extiende hasta los bordes
function pegar(geo, mat) {
  const k = geo.userData.proporcion / 1.6
  const { map } = mat
  if (k > 1) {
    map.repeat.x = k
    map.offset.x = (1 - k) / 2
  } else {
    map.repeat.y = 1 / k
    map.offset.y = (1 - 1 / k) / 2
  }
  return malla(geo, mat)
}

const estrias = (n, f) => (u) => Math.max(0, Math.sin(u * Math.PI * 2 * n)) * f
const tapa = (r, h, y, mat, x = 0) =>
  malla(cuerpo([[0, r * 0.98], [h * 0.8, r], [h, r * 0.92], [h, 0.001]], { seg: 160, arruga: estrias(36, 0.05) }), mat, x, y)

function pet() {
  const g = new THREE.Group()
  const s = [[-1.25, 0.001], [-1.2, 0.22], [-1.25, 0.36], [-1.17, 0.45], [-1, 0.47]]
  for (let y = -0.9; y < -0.3; y += 0.15) s.push([y, 0.47], [y + 0.075, 0.435])
  const e = s.length + 1
  s.push([-0.28, 0.47], [-0.2, 0.455], [0.42, 0.455], [0.5, 0.47], [0.7, 0.42], [0.92, 0.24], [1.02, 0.155], [1.24, 0.15])
  const vidrio = new THREE.MeshPhysicalMaterial({
    color: '#dff5ee', roughness: 0.04, transmission: 1, thickness: 0.35, ior: 1.38,
    attenuationColor: '#a9ddcf', attenuationDistance: 1.6, clearcoat: 1, clearcoatRoughness: 0.05, envMapIntensity: 1.5,
  })
  g.add(malla(cuerpo(s, { seg: 96 }), vidrio))
  g.add(malla(cuerpo(s, { v0: e, v1: e + 1, fuera: 0.006, seg: 96 }), plastico('#f3ca4a')))
  g.add(pegar(cuerpo(s, { v0: e, v1: e + 1, fuera: 0.012, u0: 0.07, u1: 0.43 }), etiqueta(1, 'PET', '#f3ca4a', '#2f5a28')))
  const verde = plastico('#4d8f3d')
  g.add(tapa(0.185, 0.2, 1.12, verde))
  const aro = malla(new THREE.TorusGeometry(0.165, 0.022, 12, 60), verde, 0, 1.07)
  aro.rotation.x = Math.PI / 2
  g.add(aro)
  return g
}

function pead() {
  const g = new THREE.Group()
  const s = [
    [-1.2, 0.001], [-1.2, 0.5, 0.33, 4], [-1.12, 0.62, 0.42, 4.5], [-0.75, 0.64, 0.44, 4.5], [0.15, 0.64, 0.44, 4.5],
    [0.42, 0.56, 0.41, 4, -0.07], [0.68, 0.38, 0.32, 3, -0.2], [0.86, 0.22, 0.22, 2, -0.28], [1.05, 0.2, 0.2, 2, -0.28],
  ]
  const blanco = plastico('#fbfaf3', { roughness: 0.42, sheen: 0.4 })
  g.add(malla(cuerpo(s, { seg: 120 }), blanco))
  const asa = new THREE.CatmullRomCurve3(
    [[-0.12, 0.8], [0.14, 0.86], [0.42, 0.78], [0.56, 0.5], [0.57, 0.15], [0.5, -0.1]].map(([x, y]) => new THREE.Vector3(x, y, 0)),
  )
  const m = malla(new THREE.TubeGeometry(asa, 60, 0.115, 24), blanco)
  m.scale.z = 1.15
  g.add(m)
  g.add(pegar(cuerpo(s, { v0: 3.05, v1: 3.9, fuera: 0.008, u0: 0.085, u1: 0.415, seg: 100 }), etiqueta(2, 'PEAD', '#4d8f3d', '#ffffff')))
  g.add(tapa(0.25, 0.27, 0.98, plastico('#ce382e'), -0.28))
  return g
}

function pvc() {
  const g = new THREE.Group()
  const claro = plastico('#e3e3dd', { roughness: 0.3 })
  const gris = plastico('#8f938c', { roughness: 0.34 })
  const tubo = (r, a, b) => cuerpo([[a, r * 0.8], [a, r], [a + 0.03, r * 1.01], [b - 0.03, r * 1.01], [b, r], [b, r * 0.8], [b - 0.5, r * 0.78]], { seg: 72 })
  g.add(malla(tubo(0.31, -1.25, 1.25), claro))
  const s = [[-0.52, 0.33], [-0.52, 0.41], [-0.42, 0.42], [-0.36, 0.385], [0.36, 0.385], [0.42, 0.42], [0.52, 0.41], [0.52, 0.33]]
  g.add(malla(cuerpo(s), gris))
  g.add(pegar(cuerpo(s, { v0: 3.05, v1: 3.95, fuera: 0.008, u0: 0.1, u1: 0.4 }), etiqueta(3, 'PVC', '#333331', '#fef7e6')))
  const rama = new THREE.Group()
  rama.add(malla(tubo(0.31, 0.3, 1.15), claro), malla(cuerpo([[0.2, 0.36], [0.46, 0.36], [0.52, 0.42], [0.66, 0.42], [0.68, 0.33]]), gris))
  rama.rotation.z = -Math.PI / 2
  g.add(rama)
  g.position.x = -0.2
  const f = new THREE.Group()
  f.add(g)
  return f
}

const pliegues = (fuerza) => (u, y) => {
  const a = u * Math.PI * 2
  return fuerza * (Math.sin(a * 5 + y * 7) * 0.5 + Math.sin(a * 11 - y * 13 + 1.7) * 0.28 + Math.sin(a * 3 + y * 19 + 4) * 0.3)
}

function pebd() {
  const g = new THREE.Group()
  const film = new THREE.MeshPhysicalMaterial({
    color: '#e6f3df', roughness: 0.26, transmission: 0.55, thickness: 0.1, ior: 1.2, clearcoat: 0.7, clearcoatRoughness: 0.25, side: THREE.DoubleSide,
  })
  const s = [[-1.2, 0.001, 0.001, 3], [-1.18, 0.56, 0.2, 3], [-1.05, 0.68, 0.32, 3], [-0.6, 0.7, 0.38, 3], [0, 0.68, 0.34, 3], [0.3, 0.64, 0.24, 3], [0.52, 0.62, 0.13, 3]]
  const arruga = pliegues(0.055)
  g.add(malla(cuerpo(s, { seg: 180, pasos: 14, arruga }), film))
  const asa = (z, giro) => {
    const curva = new THREE.CatmullRomCurve3(
      [[-0.36, 0.42], [-0.35, 0.8], [-0.24, 1.1], [0, 1.22], [0.24, 1.1], [0.35, 0.8], [0.36, 0.42]].map(([x, y]) => new THREE.Vector3(x, y, 0)),
    )
    const m = malla(new THREE.TubeGeometry(curva, 60, 0.075, 14), film, 0, 0, z)
    m.scale.z = 0.35
    m.rotation.x = giro
    return m
  }
  g.add(asa(0.1, 0.06), asa(-0.1, -0.08))
  g.add(pegar(cuerpo(s, { v0: 3.1, v1: 4.35, fuera: 0.014, u0: 0.09, u1: 0.41, seg: 120, pasos: 16, arruga }), etiqueta(4, 'PEBD', '#528844', '#ffffff')))
  return g
}

function pp() {
  const g = new THREE.Group()
  const s = [[-0.95, 0.001], [-0.95, 0.5], [-0.88, 0.58], [-0.6, 0.63], [0.35, 0.77], [0.5, 0.79], [0.52, 0.86], [0.6, 0.86]]
  g.add(malla(cuerpo(s, { seg: 110 }), plastico('#eaa04f', { roughness: 0.3 })))
  g.add(pegar(cuerpo(s, { v0: 3.08, v1: 3.95, fuera: 0.008, u0: 0.1, u1: 0.4 }), etiqueta(5, 'PP', '#fef7e6', '#2f5a28')))
  const t = [[0.52, 0.88], [0.54, 0.91], [0.68, 0.91], [0.73, 0.87], [0.73, 0.76], [0.67, 0.73], [0.67, 0.3], [0.7, 0.26], [0.7, 0.001]]
  g.add(malla(cuerpo(t, { seg: 110 }), plastico('#ce382e', { roughness: 0.28 })))
  return g
}

function ps() {
  const g = new THREE.Group()
  // Relieve de bolitas prensadas
  const c = document.createElement('canvas')
  c.width = c.height = 512
  const x = c.getContext('2d')
  x.fillStyle = '#555'
  x.fillRect(0, 0, 512, 512)
  const r = azar(9)
  for (let i = 0; i < 1500; i++) {
    const [a, b, q] = [r() * 512, r() * 512, 9 + r() * 8]
    const gr = x.createRadialGradient(a, b, 0, a, b, q)
    gr.addColorStop(0, '#fff')
    gr.addColorStop(0.8, '#999')
    gr.addColorStop(1, '#333')
    x.fillStyle = gr
    x.beginPath()
    x.arc(a, b, q, 0, 7)
    x.fill()
  }
  const relieve = new THREE.CanvasTexture(c)
  relieve.wrapS = relieve.wrapT = THREE.RepeatWrapping
  relieve.repeat.set(4, 9)
  const icopor = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.85, bumpMap: relieve, bumpScale: 1.6 })
  const s = [[-1.15, 0.001], [-1.15, 0.42], [-1.1, 0.46], [-0.75, 0.49], [0.35, 0.6], [0.75, 0.64], [0.78, 0.7], [0.88, 0.7], [0.9, 0.62], [0.3, 0.53], [-0.9, 0.4], [-0.95, 0.001]]
  g.add(malla(cuerpo(s, { seg: 110 }), icopor))
  g.add(pegar(cuerpo(s, { v0: 3.02, v1: 3.9, fuera: 0.01, u0: 0.09, u1: 0.41 }), etiqueta(6, 'PS', '#c5dbbe', '#2f5a28')))
  const bola = new THREE.SphereGeometry(0.05, 16, 12)
  for (let i = 0; i < 26; i++) {
    const a = r() * 7
    const m = malla(bola, icopor, Math.cos(a) * (0.2 + r() * 0.75), 1.0 + r() * 0.35 - (i > 14 ? r() * 1.8 : 0), Math.sin(a) * (0.75 + r() * 0.3))
    if (i > 14) m.position.x = Math.sign(Math.cos(a)) * (0.8 + r() * 0.25)
    m.scale.setScalar(0.5 + r() * 0.8)
    g.add(m)
  }
  return g
}

function otros() {
  const g = new THREE.Group()
  const s = [
    [-1.25, 0.72, 0.012], [-1.08, 0.72, 0.014], [-1.04, 0.72, 0.03], [-0.8, 0.7, 0.17], [-0.45, 0.67, 0.31],
    [0.45, 0.67, 0.31], [0.8, 0.7, 0.17], [1.04, 0.72, 0.03], [1.08, 0.72, 0.014], [1.25, 0.72, 0.012],
  ]
  const p = pliegues(0.06)
  const arruga = (u, y) => p(u, y) * (Math.abs(y) > 0.5 ? 1.5 : 0.7) * (Math.abs(y) > 1.05 ? 0.1 : 1)
  const foil = new THREE.MeshPhysicalMaterial({ color: '#4fa03f', metalness: 0.75, roughness: 0.27, clearcoat: 0.6, envMapIntensity: 1.5 })
  g.add(malla(cuerpo(s, { seg: 200, pasos: 14, arruga }), foil))
  const cinta = new THREE.MeshPhysicalMaterial({ color: '#e9ebe4', metalness: 0.9, roughness: 0.25 })
  for (const y of [-1.165, 1.165])
    for (let i = 0; i < 5; i++) g.add(malla(new THREE.BoxGeometry(1.42, 0.012, 0.04), cinta, 0, y + (i - 2) * 0.032))
  g.add(pegar(cuerpo(s, { v0: 4.02, v1: 4.98, fuera: 0.012, u0: 0.1, u1: 0.4, seg: 120, pasos: 40, arruga }), etiqueta(7, 'OTROS', '#f3ca4a', '#2f5a28')))
  return g
}

export const envases = [pet, pead, pvc, pebd, pp, ps, otros]

// Botella sencilla para los montones y los objetos que viajan
export const botellita = () =>
  cuerpo([[-0.5, 0.001], [-0.5, 0.17], [-0.44, 0.2], [0.1, 0.2], [0.25, 0.17], [0.38, 0.08], [0.42, 0.095], [0.52, 0.09], [0.52, 0.001]], { seg: 14, pasos: 1 })
