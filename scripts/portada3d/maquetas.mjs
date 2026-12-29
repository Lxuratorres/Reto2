// Las tres maquetas de la portada: comunidad, recicladores y empresas.
// Cada una se arma con piezas sencillas de un solo color y se funde en una malla.
import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { cuerpo } from '../../src/components/escenas/base.js'
import { hornear, perfil, torno } from './formas.mjs'

const TAU = Math.PI * 2
const HACIA_ARRIBA = new THREE.Vector3(0, 1, 0)
export function azar(s) {
  return () => (s = (s * 16807) % 2147483647) / 2147483647
}

/* ---------- Taller: junta piezas con su color y su brillo ---------- */
export class Taller {
  constructor() {
    this.partes = []
    this.pila = [new THREE.Matrix4()]
  }
  // Todo lo que se agregue dentro de «f» queda movido, girado y escalado
  en({ pos = [0, 0, 0], giro = [0, 0, 0], escala = 1 }, f) {
    const m = new THREE.Matrix4().compose(
      new THREE.Vector3(...pos),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(...giro)),
      new THREE.Vector3().setScalar(escala),
    )
    this.pila.push(this.pila.at(-1).clone().multiply(m))
    f()
    this.pila.pop()
  }
  pon(g, color, aspero = 0.6, pos = [0, 0, 0], giro = [0, 0, 0], escala = 1) {
    this.en({ pos, giro, escala }, () => {
      const c = (g.index ? g : indexar(g)).clone().applyMatrix4(this.pila.at(-1))
      for (const k of Object.keys(c.attributes)) if (!['position', 'normal'].includes(k)) c.deleteAttribute(k)
      const n = c.attributes.position.count
      const t = new THREE.Color(color)
      const tinte = new Float32Array(n * 3)
      for (let i = 0; i < n; i++) t.toArray(tinte, i * 3)
      c.setAttribute('color', new THREE.BufferAttribute(tinte, 3))
      c.userData = { aspero }
      this.partes.push(c)
    })
  }
  fundir(opciones) {
    const g = mergeGeometries(this.partes)
    hornear(g, opciones)
    // Lo que queda encerrado o mira hacia abajo no se ve nunca: se quita
    const [I, luz, N] = [g.index.array, g.attributes.uv, g.attributes.normal]
    const visibles = []
    for (let i = 0; i < I.length; i += 3) {
      const v = [I[i], I[i + 1], I[i + 2]]
      if (Math.max(...v.map((k) => luz.getX(k))) < 0.004 || Math.max(...v.map((k) => N.getY(k))) < -0.9) continue
      visibles.push(...v)
    }
    g.setIndex(visibles)
    let o = 0
    for (const p of this.partes) for (let i = 0; i < p.attributes.position.count; i++) g.attributes.uv.setY(o++, p.userData.aspero)
    return g
  }
}
function indexar(g) {
  g.setIndex([...Array(g.attributes.position.count).keys()])
  return g
}

/* ---------- Piezas básicas ---------- */
// Caja con los bordes redondeados. «paso» reparte puntos para que la sombra horneada se vea suave
export function caja(w, h, d, r = 0.012, paso = 0.12) {
  r = Math.min(r, w / 2.01, h / 2.01, d / 2.01)
  const medio = [w / 2, h / 2, d / 2]
  const cortes = medio.map((H, k) => {
    const n = Math.max(1, Math.round((2 * (H - r)) / (paso[k] ?? paso)))
    const dentro = Array.from({ length: n + 1 }, (_, i) => -(H - r) + (2 * (H - r) * i) / n)
    return [-H, -H + r * 0.42, ...dentro, H - r * 0.42, H]
  })
  const pos = []
  const nor = []
  const idx = []
  for (let eje = 0; eje < 3; eje++)
    for (const lado of [-1, 1]) {
      const [a, b] = [(eje + 1) % 3, (eje + 2) % 3]
      const base = pos.length / 3
      const [A, B] = [cortes[a], cortes[b]]
      for (const x of A)
        for (const y of B) {
          const p = [0, 0, 0]
          p[eje] = lado * medio[eje]
          p[a] = x
          p[b] = y
          const q = p.map((v, k) => Math.min(medio[k] - r, Math.max(r - medio[k], v)))
          const n = p.map((v, k) => v - q[k])
          const l = Math.hypot(...n) || 1
          q.forEach((v, k) => {
            pos.push(v + (n[k] / l) * r)
            nor.push(n[k] / l)
          })
        }
      for (let i = 0; i < A.length - 1; i++)
        for (let j = 0; j < B.length - 1; j++) {
          const p = base + i * B.length + j
          const q = p + B.length
          if (lado > 0) idx.push(p, q, q + 1, p, q + 1, p + 1)
          else idx.push(p, q + 1, q, p, p + 1, q + 1)
        }
    }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3))
  g.setIndex(idx)
  return g
}
const tubo = (puntos, r, lados = 10, tramos = 12) =>
  new THREE.TubeGeometry(new THREE.CatmullRomCurve3(puntos.map((p) => new THREE.Vector3(...p))), tramos, r, lados)
const bola = (r, a = 20, b = 14) => new THREE.SphereGeometry(r, a, b)
const disco = (puntos, seg = 32, r0) => torno(perfil(puntos, r0), seg)
function barra(t, a, b, r, color, aspero, r2 = r) {
  const p = new THREE.Vector3(...a)
  const q = new THREE.Vector3(...b)
  const largo = p.distanceTo(q)
  const g = cuerpo([[-r, 0.001], [-r * 0.6, r * 0.8], [0, r], [largo, r2], [largo + r2 * 0.6, r2 * 0.8], [largo + r2, 0.001]], { seg: 11, pasos: 1 })
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(HACIA_ARRIBA, q.sub(p).normalize()))
  t.pon(g, color, aspero, a)
}

/* ---------- Base redonda: cada actor tiene su piso y su color de franja ---------- */
function plataforma(t, { piso = '#cfe3bd', franja = '#f5ce4b', costado = '#4f9a45' } = {}) {
  // Muchos anillos: ahí se hornea la sombra que deja cada cosa en el piso
  t.pon(disco(Array.from({ length: 24 }, (_, i) => [0.955 * (1 - i / 23) + 0.001, 0]), 80, 0.0001), piso, 0.78)
  t.pon(disco([[0.945, -0.05], [0.985, -0.045], [0.996, -0.02], [0.99, 0.008], [0.965, 0.014], [0.95, -0.01]], 84, 0.01), '#fbfaf0', 0.3)
  t.pon(disco([[0.94, -0.088], [1.002, -0.088], [1.004, -0.07], [1.002, -0.052], [0.94, -0.052]], 84, 0.006), franja, 0.34)
  t.pon(disco([[0.93, -0.142], [0.985, -0.142], [0.996, -0.122], [0.99, -0.09], [0.94, -0.088]], 84, 0.01), '#fbfaf0', 0.3)
  t.pon(disco([[0.001, -0.34], [0.72, -0.34], [0.89, -0.32], [0.95, -0.26], [0.965, -0.17], [0.93, -0.15]], 84, 0.045), costado, 0.4)
}
// Placas del piso, apenas levantadas
const losa = (t, w, d, color, pos, giro = 0, aspero = 0.8) => t.pon(caja(w, 0.012, d, 0.004, 0.06), color, aspero, [pos[0], 0.004, pos[1]], [0, giro, 0])

/* ---------- Plantas ---------- */
function hojaPlana(largo, ancho, cae, n = 6) {
  const pos = []
  const idx = []
  for (let i = 0; i <= n; i++) {
    const u = i / n
    const w = ancho * Math.sin(Math.PI * Math.min(1, u * 0.93 + 0.07)) ** 0.7
    const x = largo * u
    const y = largo * (0.3 * u - cae * u * u)
    pos.push(x, y - w * 0.35, -w, x, y, 0, x, y - w * 0.35, w)
    if (i) {
      const q = i * 3
      idx.push(q - 3, q - 2, q, q - 2, q + 1, q, q - 2, q - 1, q + 1, q - 1, q + 2, q + 1)
    }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setIndex(idx)
  g.computeVertexNormals()
  return g
}
function palmera(t, x, z, alto, semilla) {
  const r = azar(semilla)
  const lado = r() - 0.5
  t.pon(tubo([[x, 0, z], [x + lado * 0.05, alto * 0.4, z], [x + lado * 0.2, alto, z]], 0.026, 9, 10), '#a5835a', 0.8)
  const c = [x + lado * 0.2, alto, z]
  for (let i = 0; i < 13; i++) {
    const a = (i / 13) * TAU + r() * 0.3
    const g = hojaPlana(0.3 + r() * 0.08, 0.036, 0.75 + r() * 0.55, 7)
    t.pon(g, ['#3f8a35', '#56a344', '#2f7430'][i % 3], 0.5, c, [0, a, i % 2 ? 0.35 : 0])
  }
  for (let i = 0; i < 3; i++) t.pon(bola(0.028, 10, 8), '#8a6a3c', 0.5, [c[0] + Math.cos(i * 2.1) * 0.035, c[1] - 0.03, c[2] + Math.sin(i * 2.1) * 0.035])
}
function arbol(t, x, z, alto, semilla) {
  const r = azar(semilla)
  t.pon(tubo([[x, 0, z], [x + 0.01, alto * 0.55, z]], 0.02, 8, 3), '#8d6b47', 0.85)
  const copa = [[0, 0.68, 0, 0.27], [0.14, 0.56, 0.05, 0.19], [-0.14, 0.58, -0.02, 0.2], [0.02, 0.56, 0.14, 0.18], [0, 0.9, 0, 0.17]]
  for (const [a, b, c, q] of copa) {
    t.pon(bola(q * alto * 0.86, 12, 9), '#357a2c', 0.8, [x + a * alto, b * alto, z + c * alto])
    const n = Math.round(170 * q * 4 * 0.45)
    for (let i = 0; i < n; i++) {
      const y = 1 - (2 * (i + 0.5)) / n
      const f = i * 2.39996 + r()
      const s = Math.sqrt(1 - y * y)
      const d = new THREE.Vector3(s * Math.cos(f), y, s * Math.sin(f))
      const g = hojaPlana(0.075 * alto * 1.3, 0.024 * alto * 1.5, 0.2, 2)
      g.rotateX(r() * 6)
      g.rotateZ(0.9 + r() * 0.5)
      g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(HACIA_ARRIBA, d))
      // Las hojas toman la luz de la copa, no la de su propia cara
      const N = g.attributes.normal
      for (let k = 0; k < N.count; k++) N.setXYZ(k, d.x, d.y, d.z)
      t.pon(g, ['#4c9a38', '#5fae47', '#3d8731', '#79bf57'][Math.floor(r() * 4)], 0.6, [x + a * alto + d.x * q * alto * 0.8, b * alto + d.y * q * alto * 0.8, z + c * alto + d.z * q * alto * 0.8])
    }
  }
}
const arbusto = (t, x, z, s, semilla) => t.en({ pos: [x, -0.3 * s, z] }, () => arbol(t, 0, 0, s, semilla))

/* ---------- Personas de un metro de alto; miran hacia +z ---------- */
function persona(t, { pos, giro = 0, alto = 1, piel, arriba, abajo, pelo, falda, chaleco, casco, gorra, manos, paso = 0.05 }) {
  t.en({ pos, giro: [0, giro, 0], escala: alto }, () => {
    for (const x of [-1, 1]) {
      const z = x * paso
      if (!falda) barra(t, [x * 0.062, 0.47, 0], [x * 0.07, 0.07, z], 0.058, abajo, 0.75, 0.042)
      else barra(t, [x * 0.045, 0.3, 0], [x * 0.05, 0.07, z], 0.034, piel, 0.55, 0.028)
      t.pon(caja(0.075, 0.055, 0.15, 0.027, 0.1), '#2f3a30', 0.6, [x * 0.07, 0.028, z + 0.028])
    }
    const torso = [[0.42, 0.001], [0.425, 0.095, 0.07], [0.5, 0.112, 0.08], [0.64, 0.118, 0.082], [0.755, 0.13, 0.076], [0.8, 0.1, 0.062], [0.83, 0.045, 0.042]]
    if (falda) t.pon(cuerpo([[0.24, 0.001], [0.245, 0.17, 0.14], [0.36, 0.14, 0.11], [0.52, 0.098, 0.074]], { seg: 28, pasos: 4 }), falda, 0.7)
    t.pon(cuerpo(torso, { seg: 28, pasos: 4 }), arriba, 0.7)
    if (chaleco) {
      t.pon(cuerpo(torso, { v0: 1.1, v1: 4.9, fuera: 0.012, seg: 28, pasos: 4 }), chaleco, 0.55)
      for (const v of [1.75, 2.9]) t.pon(cuerpo(torso, { v0: v, v1: v + 0.28, fuera: 0.018, seg: 28, pasos: 5 }), '#f8f8e6', 0.25)
      for (const x of [-0.055, 0.055]) t.pon(caja(0.022, 0.24, 0.012, 0.005, 0.08), '#f8f8e6', 0.25, [x, 0.65, 0.093], [0.02, 0, 0])
    }
    t.pon(cuerpo([[0.8, 0.036], [0.88, 0.034]], { seg: 14, pasos: 2 }), piel, 0.5)
    const cabeza = bola(0.088, 26, 20)
    cabeza.scale(0.92, 1.1, 0.98)
    t.pon(cabeza, piel, 0.48, [0, 0.925, 0])
    t.pon(bola(0.0125, 8, 6), piel, 0.5, [0, 0.914, 0.087])
    for (const x of [-1, 1]) {
      const oreja = bola(0.019, 10, 8)
      oreja.scale(0.5, 1, 0.8)
      t.pon(oreja, piel, 0.5, [x * 0.081, 0.918, 0.002])
      const ojo = bola(0.0088, 8, 6)
      ojo.scale(1, 1.25, 0.5)
      t.pon(ojo, '#1d1512', 0.15, [x * 0.03, 0.934, 0.0825])
      t.pon(caja(0.024, 0.005, 0.008, 0.002, 0.2), '#241813', 0.8, [x * 0.031, 0.956, 0.081], [0, x * 0.25, x * -0.08])
    }
    // Sonrisa
    t.pon(tubo([[-0.021, 0.893, 0.0785], [0, 0.886, 0.0835], [0.021, 0.893, 0.0785]], 0.0032, 5, 6), '#5e2b22', 0.6)
    t.pon(new THREE.TorusGeometry(0.046, 0.012, 8, 20).rotateX(Math.PI / 2).scale(1, 1, 0.9), chaleco ? '#17463a' : arriba, 0.7, [0, 0.822, 0])
    if (!falda) t.pon(cuerpo([[0.435, 0.099, 0.074], [0.462, 0.1015, 0.0755]], { seg: 28, pasos: 1 }), '#4a3423', 0.5)
    if (pelo) {
      const g = new THREE.SphereGeometry(0.096, 26, 14, 0, TAU, 0, 1.75)
      g.scale(0.95, 1.08, 1)
      t.pon(g, pelo.color, 0.8, [0, 0.938, -0.014], [-0.42, 0, 0])
      if (pelo.mono) t.pon(bola(0.052, 16, 12), pelo.color, 0.8, [0, 1.03, -0.055])
      if (pelo.rizos) {
        const r = azar(pelo.rizos)
        for (let i = 0; i < 46; i++) {
          const y = 1 - (i / 46) * 1.05
          const s = Math.sqrt(1 - y * y)
          const a = i * 2.39996
          if (Math.sin(a) * s > 0.62 && y < 0.6) continue
          t.pon(bola(0.027 + r() * 0.01, 8, 6), pelo.color, 0.85, [s * Math.cos(a) * 0.092, 0.942 + y * 0.1, s * Math.sin(a) * 0.092 - 0.012])
        }
      }
    }
    const tela = casco || gorra
    if (tela) {
      const g = new THREE.SphereGeometry(0.103, 28, 12, 0, TAU, 0, Math.PI / 2)
      g.scale(0.97, 0.98, 1.05)
      t.pon(g, tela, casco ? 0.22 : 0.7, [0, 0.948, 0])
      const ala = disco([[0.001, 0], [casco ? 0.122 : 0.085, 0], [casco ? 0.122 : 0.085, 0.012], [0.001, 0.012]], 28, 0.005)
      t.pon(ala, tela, casco ? 0.22 : 0.7, [0, 0.943, casco ? 0.012 : 0.07])
      if (casco) t.pon(caja(0.022, 0.012, 0.13, 0.005, 0.05), tela, 0.22, [0, 1.046, 0])
    }
    manos.forEach(([codo, mano], i) => {
      const x = i ? 0.137 : -0.137
      barra(t, [x, 0.755, 0], codo, 0.043, arriba, 0.7, 0.037)
      barra(t, codo, mano, 0.03, piel, 0.5, 0.025)
      t.pon(bola(0.034, 12, 10), chaleco ? '#e9e4cf' : piel, 0.55, mano)
    })
  })
}

/* ---------- Objetos ---------- */
function flechas() {
  // Triángulo de reciclaje: tres flechas que se persiguen
  const g = []
  for (let i = 0; i < 3; i++) {
    const s = new THREE.Shape()
    s.moveTo(-0.52, -0.62)
    s.lineTo(0.18, -0.62)
    s.lineTo(0.18, -0.82)
    s.lineTo(0.56, -0.47)
    s.lineTo(0.18, -0.12)
    s.lineTo(0.18, -0.32)
    s.lineTo(-0.35, -0.32)
    s.closePath()
    const e = new THREE.ExtrudeGeometry(s, { depth: 0.08, bevelEnabled: false })
    e.rotateZ((i * TAU) / 3)
    g.push(indexar(e))
  }
  return mergeGeometries(g)
}
function hojaLogo() {
  const s = new THREE.Shape()
  s.moveTo(-0.5, -0.5)
  s.bezierCurveTo(-0.62, 0.3, 0.05, 0.55, 0.55, 0.55)
  s.bezierCurveTo(0.6, -0.1, 0.2, -0.62, -0.5, -0.5)
  return indexar(new THREE.ExtrudeGeometry(s, { depth: 0.14, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 2, curveSegments: 14 }))
}
function caneca(t, pos, giro, color, tapa, s = 1, marca = '#ffffff') {
  t.en({ pos, giro: [0, giro, 0], escala: s }, () => {
    t.pon(cuerpo([[0.03, 0.001], [0.03, 0.1, 0.095, 7], [0.36, 0.135, 0.128, 7], [0.4, 0.138, 0.13, 7]], { seg: 40, pasos: 4 }), color, 0.42)
    t.pon(caja(0.31, 0.035, 0.3, 0.014, 0.1), tapa, 0.38, [0, 0.415, 0.004], [-0.05, 0, 0])
    t.pon(caja(0.2, 0.022, 0.03, 0.009, 0.1), tapa, 0.38, [0, 0.425, -0.16])
    for (const x of [-0.09, 0.09]) t.pon(new THREE.CylinderGeometry(0.036, 0.036, 0.03, 16), '#2f3a30', 0.6, [x, 0.036, -0.09], [0, 0, Math.PI / 2])
    if (marca) t.pon(flechas(), marca, 0.45, [0, 0.235, 0.117], [-0.09, 0, 0], 0.085)
  })
}
const frasco = (seg = 12) => cuerpo([[0, 0.001], [0, 0.03], [0.005, 0.036], [0.1, 0.036], [0.135, 0.014], [0.16, 0.014], [0.163, 0.001]], { seg, pasos: 1 })
function monton(t, n, colores, donde, semilla, s = 0.8) {
  const r = azar(semilla)
  const g = frasco(7)
  for (let i = 0; i < n; i++) t.pon(g, colores[Math.floor(r() * colores.length)], 0.3, donde(r), [r() * 6, r() * 6, r() * 6], s * (0.85 + r() * 0.3))
}
function paca(t, pos, giro, colores, semilla) {
  const r = azar(semilla)
  const [w, h, d] = [0.34, 0.22, 0.24]
  t.en({ pos, giro: [0, giro, 0] }, () => {
    t.pon(caja(w * 0.95, h * 0.95, d * 0.95, 0.02, 0.08), colores[0], 0.6, [0, h / 2, 0])
    for (let i = 0; i < 78; i++) {
      const cara = i % 3
      const [a, b] = [r() - 0.5, r() - 0.5]
      const p = cara === 0 ? [a * w, h / 2 + b * h, d / 2] : cara === 1 ? [a * w, h, b * d] : [w / 2 * (r() > 0.5 ? 1 : -1), h / 2 + a * h, b * d]
      t.pon(new THREE.BoxGeometry(0.055 + r() * 0.03, 0.022, 0.05), colores[Math.floor(r() * colores.length)], 0.32, p, [cara === 0 ? 1.57 + (r() - 0.5) * 0.7 : (r() - 0.5) * 0.7, r() * 3, cara === 2 ? 1.57 : (r() - 0.5) * 0.7])
    }
    for (const x of [-0.09, 0.09]) t.pon(caja(0.014, h + 0.035, d + 0.045, 0.005, 0.2), '#2f5d3a', 0.5, [x, h / 2, 0])
  })
}
export function cajaCarton(t, s = 1) {
  const c = '#c69a63'
  const [w, h, d] = [0.5 * s, 0.34 * s, 0.38 * s]
  const g = 0.014 * s
  t.pon(caja(w, g, d, 0.004, 0.09), c, 0.85, [0, g / 2, 0])
  for (const z of [-1, 1]) t.pon(caja(w, h, g, 0.004, 0.09), c, 0.85, [0, h / 2, (z * d) / 2])
  for (const x of [-1, 1]) t.pon(caja(g, h, d, 0.004, 0.09), '#bb8f58', 0.85, [(x * w) / 2, h / 2, 0])
  for (const z of [-1, 1]) t.pon(caja(w, g, d * 0.48, 0.004, 0.09), '#d2a872', 0.85, [0, h + d * 0.1, z * (d / 2 + d * 0.2)], [z * 0.5, 0, 0])
  for (const x of [-1, 1]) t.pon(caja(w * 0.36, g, d, 0.004, 0.09), '#cda06a', 0.85, [x * (w / 2 + w * 0.13), h + w * 0.1, 0], [0, 0, x * -0.62 + (x > 0 ? 1.24 : -1.24)])
  t.pon(flechas(), '#7d5a30', 0.85, [0, h * 0.48, d / 2 + g * 0.45], [0, 0, 0], h * 0.27)
}

/* ---------- 1. Comunidad: una familia separa frente a su casa ---------- */
export function comunidad() {
  const t = new Taller()
  plataforma(t, { franja: '#f5c431' })
  // Andén de losas frente a la casa
  for (let i = -3; i <= 3; i++) for (let j = 0; j < 2; j++) losa(t, 0.19, 0.17, (i + j) % 2 ? '#efe3c8' : '#e3cfa8', [i * 0.2 - 0.06, 0.3 + j * 0.18])
  // Casa de balcón, como las del centro de Cartagena
  t.en({ pos: [-0.1, 0, -0.44], giro: [0, 0.1, 0] }, () => {
    const muro = '#f2c84f'
    const blanco = '#fbf8ea'
    const madera = '#7d5233'
    t.pon(caja(0.92, 0.92, 0.42, 0.016, 0.07), muro, 0.82, [0, 0.46, 0])
    t.pon(caja(0.98, 0.05, 0.48, 0.014, 0.1), blanco, 0.7, [0, 0.935, 0])
    t.pon(caja(0.94, 0.07, 0.44, 0.014, 0.1), blanco, 0.7, [0, 0.035, 0])
    // Tejado a dos aguas
    for (const z of [-1, 1]) {
      t.pon(caja(1.04, 0.035, 0.33, 0.012, 0.09), '#b9603a', 0.8, [0, 1.03, z * 0.132], [z * 0.6, 0, 0])
      for (let i = 0; i < 16; i++) t.pon(new THREE.CylinderGeometry(0.017, 0.017, 0.335, 8, 2).rotateX(Math.PI / 2), '#c8714a', 0.8, [-0.49 + i * 0.0653, 1.048, z * 0.14], [z * 0.6, 0, 0])
    }
    for (const x of [-0.27, 0.27]) {
      t.pon(caja(0.2, 0.36, 0.03, 0.01, 0.1), blanco, 0.7, [x, 0.2, 0.21])
      t.pon(caja(0.15, 0.32, 0.03, 0.008, 0.1), '#2f7d5c', 0.5, [x, 0.17, 0.222])
      t.pon(caja(0.19, 0.27, 0.03, 0.01, 0.1), blanco, 0.7, [x, 0.7, 0.21])
      t.pon(caja(0.14, 0.24, 0.03, 0.008, 0.1), '#2f7d5c', 0.5, [x, 0.69, 0.222])
    }
    // Balcón de madera con flores
    t.pon(caja(0.86, 0.03, 0.2, 0.009, 0.08), madera, 0.6, [0, 0.49, 0.3])
    for (const x of [-0.36, -0.12, 0.12, 0.36]) t.pon(caja(0.03, 0.07, 0.16, 0.009, 0.1), madera, 0.6, [x, 0.44, 0.28])
    t.pon(caja(0.88, 0.026, 0.028, 0.01, 0.1), madera, 0.55, [0, 0.665, 0.39])
    for (let i = 0; i < 18; i++) t.pon(new THREE.CylinderGeometry(0.0075, 0.0075, 0.17, 5, 1, true), madera, 0.55, [-0.42 + i * 0.0494, 0.58, 0.39])
    const r = azar(9)
    for (let i = 0; i < 46; i++) {
      const x = (i % 2 ? 0.28 : -0.3) + (r() - 0.5) * 0.24
      t.pon(bola(0.02 + r() * 0.016, 7, 5), ['#d8508e', '#e673a6', '#4c9a38', '#5fae47'][Math.floor(r() * 4)], 0.7, [x, 0.655 - r() * 0.1, 0.395 + r() * 0.03])
    }
  })
  palmera(t, 0.68, -0.42, 1.08, 5)
  arbol(t, -0.77, -0.2, 0.56, 13)

  // Canecas con el código de colores de Colombia: blanco, verde y negro
  caneca(t, [0.32, 0, 0.12], -0.25, '#f7f8f4', '#e4e8de', 0.92, '#2f8a3d')
  caneca(t, [0.62, 0, 0.02], -0.38, '#3b9a41', '#2f7f36', 0.92)
  caneca(t, [0.83, 0, -0.16], -0.5, '#363c38', '#2a2f2c', 0.8)

  persona(t, {
    pos: [0.02, 0, 0.42], giro: 0.75, alto: 0.72, piel: '#9a6340', arriba: '#f8f6ea', abajo: '#3d6a80', pelo: { color: '#2a1d17' },
    manos: [[[-0.2, 0.6, 0.06], [-0.17, 0.46, 0.13]], [[0.19, 0.62, 0.1], [0.14, 0.66, 0.24]]],
  })
  t.pon(frasco(18), '#a9d8ea', 0.12, [0.215, 0.42, 0.5], [0.5, 0, -0.55], 1.15)
  t.pon(new THREE.CylinderGeometry(0.019, 0.019, 0.026, 14), '#1f6fc2', 0.35, [0.298, 0.55, 0.575], [0.5, 0, -0.55])
  persona(t, {
    pos: [-0.5, 0, 0.3], giro: 0.15, alto: 0.7, piel: '#84502f', arriba: '#3f9446', falda: '#3f9446', pelo: { color: '#1f1613', rizos: 7 },
    manos: [[[-0.2, 0.62, 0.05], [-0.12, 0.6, 0.18]], [[0.2, 0.62, 0.05], [0.12, 0.6, 0.18]]], paso: 0.02,
  })
  t.en({ pos: [-0.475, 0.385, 0.465], giro: [0, 0.15, 0] }, () => cajaCarton(t, 0.4))
  persona(t, {
    pos: [-0.22, 0, 0.58], giro: 0.35, alto: 0.5, piel: '#9c633f', arriba: '#f3c02f', abajo: '#2f6d8c', pelo: { color: '#35231a' },
    manos: [[[-0.2, 0.62, 0.06], [-0.22, 0.5, 0.12]], [[0.21, 0.82, 0.04], [0.24, 0.98, 0.08]]],
  })
  t.pon(frasco(14), '#e9f5f2', 0.15, [-0.085, 0.48, 0.575], [0.2, 0, -0.2], 0.8)
  return t.fundir({ rayos: 64, alcance: 0.45 })
}

/* ---------- 2. Recicladores: el centro de acopio ---------- */
export function recicladores() {
  const t = new Taller()
  plataforma(t, { piso: '#d3d8cb', franja: '#ff9d2e' })
  // Zona de trabajo marcada en el piso
  for (const [w, d, p] of [[1.26, 0.028, [0, 0.12]], [1.0, 0.028, [0, 0.7]], [0.028, 0.6, [-0.63, 0.41]]]) losa(t, w, d, '#f5c431', p, 0, 0.6)
  const poste = '#2f6d3a'
  for (const [x, h] of [[-0.62, 1.06], [0.5, 1.06]]) {
    t.pon(new THREE.CylinderGeometry(0.022, 0.022, h, 12), poste, 0.5, [x, h / 2, -0.62])
    t.pon(new THREE.CylinderGeometry(0.022, 0.022, h - 0.13, 12), poste, 0.5, [x, (h - 0.13) / 2, -0.12])
  }
  // Techo de zinc ondulado
  const zinc = caja(1.3, 0.022, 0.72, 0.008, [0.0165, 1, 0.14])
  const p = zinc.attributes.position
  for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) + Math.sin(p.getX(i) * 72) * 0.012)
  zinc.computeVertexNormals()
  t.pon(zinc, '#46a04c', 0.36, [-0.06, 1.03, -0.36], [0.26, 0, 0])
  t.pon(caja(0.62, 0.17, 0.02, 0.008, 0.12), '#f8f6ea', 0.5, [-0.06, 0.86, -0.1])
  t.pon(flechas(), '#2f8a3d', 0.5, [-0.06, 0.857, -0.093], [0, 0, 0], 0.07)

  const claro = ['#cfeaf0', '#a6d5e2', '#eef8f6', '#82bfd2']
  const mezcla = ['#f3c02f', '#f7f4e4', '#e8663f', '#5fae47']
  const verde = ['#4a9a50', '#8fcf83', '#dff0d2', '#2f7f42']
  paca(t, [-0.42, 0, -0.42], 0.05, claro, 3)
  paca(t, [-0.42, 0.225, -0.42], -0.06, mezcla, 5)
  paca(t, [-0.04, 0, -0.44], -0.04, verde, 8)
  paca(t, [-0.06, 0.225, -0.44], 0.07, claro, 11)
  paca(t, [-0.27, 0.45, -0.43], 0.03, verde, 17)

  // Gran saco con botellas
  t.pon(cuerpo([[0, 0.001], [0, 0.17, 0.17, 5], [0.08, 0.2, 0.2, 5], [0.34, 0.2, 0.2, 5], [0.42, 0.185, 0.185, 5]], { seg: 48, pasos: 4, arruga: (u, y) => 0.025 * Math.sin(u * TAU * 9 + y * 16) }), '#f6f2e2', 0.85, [0.36, 0, -0.34])
  monton(t, 30, ['#cfeaf0', '#a6d5e2', '#eef8f6', '#5fae47'], (r) => [0.36 + (r() - 0.5) * 0.26, 0.4 + r() * 0.07, -0.34 + (r() - 0.5) * 0.26], 41, 0.85)

  // Báscula: aquí se pesa y se registra cada entrega
  t.en({ pos: [0.72, 0, 0.12], giro: [0, -0.5, 0] }, () => {
    t.pon(caja(0.27, 0.045, 0.24, 0.012, 0.08), '#59655d', 0.35, [0, 0.026, 0.02])
    t.pon(new THREE.CylinderGeometry(0.013, 0.013, 0.5, 10), '#59655d', 0.35, [0, 0.28, -0.08])
    t.pon(caja(0.19, 0.12, 0.045, 0.018, 0.08), '#1f5a4a', 0.35, [0, 0.55, -0.07], [-0.2, 0, 0])
    t.pon(caja(0.145, 0.062, 0.01, 0.004, 0.08), '#d8f7a0', 0.2, [0, 0.558, -0.045], [-0.2, 0, 0])
    t.pon(cuerpo([[0, 0.001], [0, 0.085], [0.05, 0.108], [0.17, 0.1], [0.225, 0.045], [0.245, 0.028], [0.285, 0.05]], { seg: 30, pasos: 3, arruga: (u, y) => 0.05 * Math.sin(u * TAU * 7 + y * 20) }), '#8fc97c', 0.8, [0, 0.048, 0.04])
  })
  arbol(t, -0.84, 0.06, 0.5, 23)

  const chaleco = '#c6e23a'
  persona(t, {
    pos: [-0.38, 0, 0.32], giro: 0.42, alto: 0.84, piel: '#8e5836', arriba: '#1f5a4a', abajo: '#24483f', chaleco, casco: '#3fa34a',
    manos: [[[-0.21, 0.6, 0.04], [-0.17, 0.44, 0.12]], [[0.21, 0.64, 0.1], [0.2, 0.62, 0.26]]],
  })
  persona(t, {
    pos: [0.42, 0, 0.3], giro: -0.42, alto: 0.84, piel: '#a86f48', arriba: '#1f5a4a', abajo: '#24483f', chaleco, casco: '#2d7fc4',
    manos: [[[-0.21, 0.66, 0.1], [-0.2, 0.7, 0.26]], [[0.21, 0.6, 0.04], [0.19, 0.44, 0.1]]],
  })
  // Caneca abierta: ahí clasifican
  t.en({ pos: [0.02, 0, 0.42], escala: 1.12 }, () => {
    t.pon(cuerpo([[0.02, 0.001], [0.02, 0.12, 0.11, 7], [0.38, 0.165, 0.15, 7], [0.4, 0.178, 0.163, 7], [0.42, 0.178, 0.163, 7]], { seg: 44, pasos: 4 }), '#2f9440', 0.4)
    t.pon(flechas(), '#ffffff', 0.45, [0, 0.22, 0.138], [-0.1, 0, 0], 0.1)
    monton(t, 20, ['#cfeaf0', '#a6d5e2', '#f3c02f', '#ffffff'], (r) => [(r() - 0.5) * 0.2, 0.4 + r() * 0.05, (r() - 0.5) * 0.18], 57, 0.8)
  })
  t.pon(frasco(16), '#a9d8ea', 0.12, [0.2, 0.585, 0.475], [0.2, 0, 0.9], 1.1)
  return t.fundir({ rayos: 64, alcance: 0.45 })
}

/* ---------- 3. Empresas: la planta que transforma ---------- */
export function empresas() {
  const t = new Taller()
  plataforma(t, { franja: '#2f9fc4', piso: '#d6e4cd' })
  // Patio de carga
  t.en({ pos: [0.02, 0, 0.3], giro: [0, -0.18, 0] }, () => {
    for (let i = -2; i <= 2; i++) for (let j = 0; j < 2; j++) losa(t, 0.255, 0.25, (i + j) % 2 ? '#e8ebe3' : '#dbe0d6', [i * 0.262, j * 0.257 + 0.07])
  })
  const blanco = '#f6f5ec'
  const vidrio = '#1f7f73'
  const ventanal = (x, y, z, w, h, n, filas = 1, giro = 0) => {
    t.en({ pos: [x, y, z], giro: [0, giro, 0] }, () => {
      t.pon(caja(w, h, 0.02, 0.004, 0.09), vidrio, 0.06, [0, 0, 0])
      for (let i = 0; i <= n; i++) t.pon(caja(0.012, h + 0.012, 0.034, 0.004, 0.3), '#dfe6da', 0.4, [-w / 2 + (w * i) / n, 0, 0.002])
      for (let i = 0; i <= filas; i++) t.pon(caja(w + 0.012, 0.012, 0.034, 0.004, 0.3), '#dfe6da', 0.4, [0, -h / 2 + (h * i) / filas, 0.002])
    })
  }
  t.en({ pos: [0.02, 0, -0.16], giro: [0, -0.3, 0] }, () => {
    // Cuerpo bajo, torre y nave con techo en diente de sierra
    t.pon(caja(0.62, 0.5, 0.52, 0.012, 0.065), blanco, 0.55, [-0.42, 0.25, 0.04])
    t.pon(caja(0.68, 0.04, 0.58, 0.012, 0.1), '#e3e8dc', 0.5, [-0.42, 0.515, 0.04])
    t.pon(caja(0.4, 1.08, 0.46, 0.012, 0.065), blanco, 0.55, [0.09, 0.54, 0])
    t.pon(caja(0.44, 0.035, 0.5, 0.012, 0.1), '#e3e8dc', 0.5, [0.09, 1.09, 0])
    ventanal(-0.42, 0.37, 0.302, 0.54, 0.15, 5)
    ventanal(-0.42, 0.13, 0.302, 0.54, 0.2, 5)
    t.pon(hojaLogo(), '#2f9440', 0.35, [0.09, 0.88, 0.235], [0, 0, 0], 0.17)
    ventanal(0.09, 0.56, 0.232, 0.28, 0.22, 3, 2)
    ventanal(0.09, 0.17, 0.232, 0.2, 0.32, 2)
    t.pon(caja(0.3, 0.024, 0.16, 0.008, 0.1), '#46a04c', 0.4, [0.09, 0.365, 0.3])
    const perfilNave = new THREE.Shape()
    perfilNave.moveTo(0, 0)
    perfilNave.lineTo(0, 0.52)
    for (let i = 0; i < 3; i++) {
      perfilNave.lineTo(i * 0.18, 0.7)
      perfilNave.lineTo((i + 1) * 0.18, 0.54)
    }
    perfilNave.lineTo(0.54, 0)
    t.pon(indexar(new THREE.ExtrudeGeometry(perfilNave, { depth: 0.5, bevelEnabled: false })), blanco, 0.55, [0.29, 0, -0.24])
    for (let i = 0; i < 3; i++) t.pon(caja(0.235, 0.02, 0.54, 0.007, 0.08), '#46a04c', 0.4, [0.29 + 0.09 + i * 0.18, 0.632, 0.01], [0, 0, -0.727])
    ventanal(0.56, 0.38, 0.268, 0.42, 0.12, 4)
    t.pon(caja(0.24, 0.24, 0.02, 0.005, 0.1), '#2f7d5c', 0.45, [0.56, 0.12, 0.268])
    for (let i = 1; i < 5; i++) t.pon(caja(0.24, 0.007, 0.028, 0.003, 0.3), '#246349', 0.45, [0.56, i * 0.048, 0.268])
    // Paneles solares
    for (const x of [-0.58, -0.4, -0.22]) t.pon(caja(0.15, 0.014, 0.24, 0.004, 0.08), '#1d4468', 0.12, [x, 0.585, 0.04], [0.35, 0, 0])
  })
  // Silos con el material recuperado
  for (const [x, z, h] of [[-0.28, -0.7, 0.86], [-0.55, -0.6, 0.7]]) {
    t.pon(cuerpo([[0, 0.13], [h, 0.13], [h + 0.015, 0.138], [h + 0.1, 0.05], [h + 0.12, 0.001]], { seg: 32, pasos: 6 }), '#e6ebe2', 0.28, [x, 0, z])
    for (const k of [0.35, 0.7]) t.pon(new THREE.CylinderGeometry(0.134, 0.134, 0.025, 32, 1, true), '#46a04c', 0.4, [x, h * k, z])
  }
  // Entra en pacas y sale como producto nuevo
  paca(t, [-0.5, 0, 0.5], 0.3, ['#cfeaf0', '#a6d5e2', '#eef8f6', '#82bfd2'], 61)
  t.en({ pos: [0.22, 0, 0.6], giro: [0, -0.15, 0] }, () => {
    t.pon(caja(0.44, 0.03, 0.26, 0.007, 0.08), '#b98d58', 0.8, [0, 0.045, 0])
    for (const x of [-0.18, 0, 0.18]) t.pon(caja(0.05, 0.035, 0.26, 0.007, 0.1), '#a67b48', 0.8, [x, 0.018, 0])
    for (let i = 0; i < 5; i++) for (let j = 0; j < 3; j++) t.pon(frasco(14), ['#3fa34a', '#f3c02f', '#f7f8f4'][j], 0.28, [-0.165 + i * 0.082, 0.06, -0.085 + j * 0.085], [0, 0, 0], 1.02)
  })
  arbol(t, 0.76, 0.32, 0.56, 71)
  arbol(t, -0.83, 0.12, 0.42, 73)
  arbusto(t, -0.18, 0.36, 0.3, 79)
  palmera(t, 0.72, -0.5, 0.86, 83)
  return t.fundir({ rayos: 64, alcance: 0.45 })
}

/* ---------- Reciclador en la playa, con su carreta (sección de actores) ---------- */
export function playa() {
  const t = new Taller()
  plataforma(t, { piso: '#ecd8a6', franja: '#ff9d2e' })
  // El mar entra por la derecha
  const mar = new THREE.Shape()
  mar.absarc(0, 0, 0.944, -1.15, 0.95, false)
  mar.bezierCurveTo(0.42, 0.5, 0.62, 0.22, 0.44, -0.06)
  mar.bezierCurveTo(0.26, -0.36, 0.5, -0.6, 0.386, -0.862)
  const agua = indexar(new THREE.ExtrudeGeometry(mar, { depth: 0.014, bevelEnabled: false, curveSegments: 40 })).rotateX(-Math.PI / 2)
  t.pon(agua, '#4db4b0', 0.08)
  const espuma = [[0.55, 0.012, -0.75], [0.5, 0.012, -0.42], [0.55, 0.012, -0.15], [0.42, 0.012, 0.12], [0.36, 0.012, 0.38], [0.42, 0.012, 0.66], [0.385, 0.012, 0.85]]
  t.pon(tubo(espuma, 0.014, 6, 40), '#ffffff', 0.6)
  palmera(t, -0.66, -0.42, 1.15, 91)
  palmera(t, -0.36, -0.7, 0.86, 97)

  t.en({ pos: [-0.02, 0, 0.08], giro: [0, 0.32, 0] }, () => {
    const madera = '#b07a45'
    persona(t, {
      pos: [-0.5, 0, 0], giro: Math.PI / 2 - 0.35, alto: 0.94, piel: '#8e5836', arriba: '#f8f6ea', abajo: '#2f5d73', chaleco: '#c6e23a', gorra: '#f5c431',
      manos: [[[-0.21, 0.62, 0.08], [-0.17, 0.58, 0.25]], [[0.21, 0.62, 0.08], [0.17, 0.58, 0.25]]], paso: 0.08,
    })
    t.en({ pos: [0.2, 0, 0] }, () => {
      t.pon(caja(0.6, 0.03, 0.4, 0.008, 0.07), madera, 0.75, [0, 0.25, 0])
      for (const z of [-0.2, 0.2]) for (const y of [0.31, 0.385]) t.pon(caja(0.62, 0.058, 0.02, 0.006, 0.08), madera, 0.75, [0, y, z])
      for (const x of [-0.3, 0.3]) for (const y of [0.31, 0.385]) t.pon(caja(0.02, 0.058, 0.4, 0.006, 0.08), madera, 0.75, [x, y, 0])
      for (const z of [-0.14, 0.14]) barra(t, [-0.28, 0.28, z], [-0.52, 0.52, z], 0.014, '#59655d', 0.4)
      for (const z of [-0.245, 0.245]) {
        t.pon(new THREE.TorusGeometry(0.15, 0.024, 12, 36), '#2b332d', 0.7, [0.06, 0.174, z])
        t.pon(new THREE.CylinderGeometry(0.028, 0.028, 0.04, 14).rotateX(Math.PI / 2), '#59655d', 0.4, [0.06, 0.174, z])
        for (let i = 0; i < 4; i++) t.pon(new THREE.CylinderGeometry(0.006, 0.006, 0.29, 6), '#59655d', 0.4, [0.06, 0.174, z], [0, 0, (i * Math.PI) / 4])
      }
      monton(t, 95, ['#cfeaf0', '#a6d5e2', '#eef8f6', '#5fae47', '#f3c02f', '#e8663f'], (r) => {
        const [x, z] = [(r() - 0.5) * 0.48, (r() - 0.5) * 0.3]
        return [x, 0.31 + r() * 0.26 * (1 - (x / 0.3) ** 2) * (1 - (z / 0.24) ** 2), z]
      }, 101, 0.95)
    })
  })
  // Lo que todavía falta por recoger
  monton(t, 13, ['#cfeaf0', '#eef8f6', '#5fae47', '#e8663f'], (r) => [-0.1 + r() * 0.5, 0.03, 0.5 + r() * 0.3], 107, 0.9)
  t.pon(cuerpo([[0, 0.001], [0, 0.11], [0.05, 0.145], [0.24, 0.135], [0.31, 0.06], [0.34, 0.035], [0.39, 0.07]], { seg: 34, pasos: 3, arruga: (u, y) => 0.05 * Math.sin(u * TAU * 7 + y * 16) }), '#f6f2e2', 0.85, [-0.62, 0, 0.42])
  return t.fundir({ rayos: 64, alcance: 0.45 })
}

/* ---------- Productos nuevos: un parque con lo que salió del material recuperado ---------- */
export function nuevos() {
  const t = new Taller()
  plataforma(t, { franja: '#5cc24a' })
  for (let i = 0; i < 9; i++) losa(t, 0.2, 0.26, i % 2 ? '#efe3c8' : '#e3cfa8', [-0.78 + i * 0.195, 0.5 - Math.sin(i * 0.4) * 0.06], 0.1 * Math.cos(i * 0.4))
  // Banca de madera plástica
  t.en({ pos: [-0.18, 0, 0.02], giro: [0, 0.16, 0] }, () => {
    for (const x of [-0.34, 0.34]) {
      t.pon(caja(0.045, 0.24, 0.27, 0.014, 0.08), '#2f7d5c', 0.5, [x, 0.12, 0.02])
      t.pon(caja(0.045, 0.3, 0.04, 0.014, 0.08), '#2f7d5c', 0.5, [x, 0.36, -0.13], [-0.18, 0, 0])
    }
    for (let i = 0; i < 4; i++) t.pon(caja(0.86, 0.034, 0.066, 0.012, 0.08), ['#4aa357', '#3f9a50'][i % 2], 0.55, [0, 0.255, -0.08 + i * 0.076])
    for (let i = 0; i < 3; i++) t.pon(caja(0.86, 0.062, 0.03, 0.012, 0.08), ['#4aa357', '#3f9a50'][i % 2], 0.55, [0, 0.345 + i * 0.078, -0.113 - i * 0.014], [-0.18, 0, 0])
  })
  persona(t, {
    pos: [0.5, 0, 0.22], giro: -0.35, alto: 0.74, piel: '#9c633f', arriba: '#f5c431', abajo: '#2f5d73', pelo: { color: '#2a1d17', mono: true },
    manos: [[[-0.21, 0.64, 0.1], [-0.13, 0.68, 0.22]], [[0.2, 0.6, 0.04], [0.18, 0.46, 0.1]]],
  })
  t.pon(frasco(20), '#3fa34a', 0.2, [0.375, 0.47, 0.41], [0.1, 0, 0.1], 1.25)
  // Materas con plantas y caneca nueva
  for (const [x, z, s, c] of [[-0.68, 0.36, 1, '#f5ce4b'], [0.2, -0.42, 1.2, '#2f9fc4']]) {
    t.pon(cuerpo([[0, 0.001], [0, 0.085 * s], [0.17 * s, 0.115 * s], [0.19 * s, 0.125 * s], [0.2 * s, 0.12 * s]], { seg: 32, pasos: 4 }), c, 0.4, [x, 0, z])
    arbusto(t, x, z, 0.44 * s, Math.round(200 + x * 50))
  }
  caneca(t, [0.76, 0, -0.14], -0.5, '#f7f8f4', '#e4e8de', 0.86, '#2f8a3d')
  arbol(t, -0.6, -0.42, 0.98, 131)
  palmera(t, 0.55, -0.56, 1.14, 137)
  return t.fundir({ rayos: 64, alcance: 0.45 })
}
