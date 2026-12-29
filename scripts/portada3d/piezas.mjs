// Los cuatro objetos de la portada, medidos sobre las fotos de referencia.
// 1 unidad = 10 cm en la botella y el galón.
import * as THREE from 'three'
import { comun, deCampo, hornear, perfil, quita, rejilla, suave, torno, une } from './formas.mjs'

const TAU = Math.PI * 2
const linea = (a, b, n) => Array.from({ length: n }, (_, i) => a + ((b - a) * i) / (n - 1))

/* ---------- Tapas estriadas ---------- */
function tapa({ r, h, estrias, hondo, banda }) {
  // v recorre: borde inferior, costado, borde superior y centro
  const f = (u, v) => {
    const a = u * TAU
    let R
    let y
    if (v < 0.7) {
      const t = v / 0.7
      y = t * h * 0.93
      const baja = banda && y < banda ? 1 : 0
      const est = suave(banda + 0.012, banda + 0.03, y) * (1 - suave(h * 0.86, h * 0.93, y))
      const corte = banda ? Math.exp(-(((y - banda) / 0.005) ** 2)) * 0.014 : 0
      R = r * (1 - 0.025 * t) + (baja ? 0.004 : 0) - corte + est * hondo * (Math.max(0, Math.cos(a * estrias)) ** 0.6 - 0.5)
    } else if (v < 0.85) {
      const t = ((v - 0.7) / 0.15) * (Math.PI / 2)
      const c = h * 0.07
      R = r * 0.975 - c + Math.cos(t) * c
      y = h * 0.93 + Math.sin(t) * c
    } else {
      const t = (v - 0.85) / 0.15
      R = (r * 0.975 - h * 0.07) * (1 - t) + 1e-4
      y = h - 0.006 * suave(0.12, 0.2, t)
    }
    return [R * Math.cos(a), y, R * Math.sin(a)]
  }
  return rejilla(f, estrias * 6, [...linea(0, 0.7, 34), ...linea(0.71, 0.85, 7), ...linea(0.87, 1, 9)])
}

/* ---------- Botella PET de 500 ml: 24 cm x 6,5 cm ---------- */
export function botella() {
  // Silueta [radio, altura]; de la base al pico
  const S = [
    [0.0001, 0.1], [0.05, 0.098], [0.12, 0.05], [0.2, 0.004], [0.245, 0.006], [0.29, 0.05], [0.318, 0.13], [0.325, 0.21], [0.325, 0.5],
    [0.325, 0.84], [0.325, 1.2], [0.325, 1.56], [0.325, 1.7], [0.317, 1.8], [0.286, 1.92], [0.232, 2.02], [0.17, 2.095],
    [0.135, 2.135], [0.128, 2.165], [0.128, 2.21], [0.128, 2.3], [0.128, 2.392], [0.122, 2.4], [0.112, 2.396], [0.11, 2.3],
  ]
  const curva = new THREE.CatmullRomCurve3(S.map(([r, y]) => new THREE.Vector3(r, y, 0)), false, 'centripetal')
  const n = S.length - 1
  const surco = (y, c, w, d) => -d * Math.exp(-(((y - c) / w) ** 2))
  const f = (u, v) => {
    const p = curva.getPoint(v)
    const a = u * TAU
    let r = p.x
    let { y } = p
    // Base de cinco pies
    if (y < 0.3 && v * n < 7.5) {
      const valle = Math.max(0, Math.cos(a * 5)) ** 2.2
      const zona = suave(0.05, 0.2, r) * (1 - suave(0.1, 0.27, y))
      y += valle * 0.085 * zona
      r -= valle * 0.035 * suave(0.2, 0.31, r) * (1 - suave(0.13, 0.27, y))
    }
    // Anillos que dan rigidez al cuerpo
    for (const c of [0.88, 1.06, 1.24, 1.42]) r += surco(y, c, 0.021, 0.024)
    r += surco(y, 1.6, 0.017, 0.016) + surco(y, 0.2, 0.017, 0.011)
    // Seis paneles hundidos con tres relieves cada uno
    if (y > 0.2 && y < 0.86) {
      const g = (((u * 6) % 1) + 1) % 1
      const dx = Math.abs(g - 0.5) * 0.34
      const dy = Math.abs(y - 0.53) - 0.235
      const q = Math.hypot(Math.max(dx - 0.095, 0), Math.max(dy, 0)) - 0.028
      r -= 0.017 * (1 - suave(-0.012, 0.012, q))
      for (const c of [0.38, 0.53, 0.68]) {
        const e = Math.hypot(Math.max(dx - 0.045, 0), y - c) - 0.013
        r += 0.009 * (1 - suave(-0.011, 0.011, e))
      }
    }
    // Aro del cuello y rosca
    const fuera = v * n < 21.4
    if (fuera) {
      r += 0.034 * suave(2.146, 2.151, y) * (1 - suave(2.164, 2.169, y))
      const paso = 0.062
      const w = ((((y - 2.215) / paso - u) % 1) + 1) % 1
      const cresta = suave(0.24, 0.42, w) * (1 - suave(0.58, 0.76, w))
      r += 0.013 * cresta * suave(2.205, 2.235, y) * (1 - suave(2.335, 2.36, y))
    }
    return [r * Math.cos(a), y, r * Math.sin(a)]
  }
  const vs = []
  const tramo = (i, k, m) => vs.push(...linea(i / n, k / n, m).slice(vs.length ? 1 : 0))
  tramo(0, 7, 34)
  tramo(7, 9, 46)
  tramo(9, 11, 78)
  tramo(11, 17, 42)
  tramo(17, 21, 84)
  tramo(21, 24, 9)
  const g = hornear(rejilla(f, 240, vs), { rayos: 24 })
  const t = hornear(tapa({ r: 0.158, h: 0.19, estrias: 60, hondo: 0.008, banda: 0.045 }).translate(0, 2.235, 0))
  return { 'pet-cuerpo': g, 'pet-tapa': t }
}

/* ---------- Envase PEAD de 2 litros: 28,4 x 13,5 x 9 cm ---------- */
export function galon() {
  const asa = new THREE.CatmullRomCurve3(
    [[-0.1, 1.9], [-0.03, 2.2], [0.1, 2.42], [0.3, 2.5], [0.48, 2.42], [0.57, 2.2], [0.575, 1.75]].map((p) => new THREE.Vector3(...p, 0)),
  ).getPoints(60)
  const campo = (x, y, z) => {
    // Cuerpo rectangular de esquinas matadas que se cierra en el hombro
    const sube = Math.max(0, y - 1.66)
    const hx = 0.675 - 0.05 * suave(0.25, 0, y) - 0.2 * sube ** 1.35
    const hz = 0.45 - 0.05 * suave(0.25, 0, y) - 0.52 * sube ** 1.25
    const R = 0.15
    const qx = Math.abs(x) - hx + R
    const qz = Math.abs(z) - hz + R
    const lados = Math.hypot(Math.max(qx, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qz), 0) - R
    let d = comun(lados, y - 2.02 + 0.1 * x, 0.16)
    d = comun(d, -y, 0.11)
    // Paneles hundidos
    const dx = Math.max(Math.abs(x) - 0.42, 0)
    const dy = Math.max(Math.abs(y - 0.88) - 0.56, 0)
    d += 0.02 * (1 - suave(0.02, 0.075, Math.hypot(dx, dy))) * suave(0.3, 0.42, Math.abs(z))
    const ez = Math.max(Math.abs(z) - 0.2, 0)
    d += 0.016 * (1 - suave(0.02, 0.075, Math.hypot(ez, dy))) * suave(0.5, 0.64, Math.abs(x))
    // Asa hueca que nace del hombro
    let m = 9
    for (let i = 0; i < asa.length - 1; i++) {
      const [a, b] = [asa[i], asa[i + 1]]
      const [bx, by] = [b.x - a.x, b.y - a.y]
      const t = Math.min(1, Math.max(0, ((x - a.x) * bx + (y - a.y) * by) / (bx * bx + by * by)))
      const e = Math.hypot(x - a.x - bx * t, y - a.y - by * t)
      m = Math.min(m, Math.hypot(e, z * 0.78))
    }
    d = une(d, m - 0.108, 0.1)
    // Cuello
    const c = Math.hypot(x + 0.36, z)
    d = une(d, Math.max(c - 0.205, y - 2.4, 1.6 - y), 0.07)
    return d
  }
  const g = hornear(deCampo(campo, [-0.8, -0.08, -0.6], [0.8, 2.72, 0.6], 0.0185))
  const t = tapa({ r: 0.262, h: 0.33, estrias: 44, hondo: 0.014, banda: 0.06 }).translate(-0.36, 2.235, 0)
  const aro = torno(perfil([[0.19, 2.175], [0.25, 2.175], [0.25, 2.215], [0.19, 2.215]], 0.012), 96).translate(-0.36, 0, 0)
  return { 'pead-cuerpo': g, 'pead-tapa': hornear(t, { otras: [g] }), 'pead-tapa-aro': hornear(aro, { otras: [g, t] }) }
}

/* ---------- Tubos y accesorios de PVC ---------- */
const TUBO = 0.3
const PARED = 0.036
const COPA = 0.372

function tubo(largo) {
  const l = largo / 2
  const i = TUBO - PARED
  return torno(perfil([[i, l], [i, -l], [TUBO, -l], [TUBO, l], [i, l]].map(([x, y]) => [x, y, 0.009])), 144)
}

function union(largo) {
  const l = largo / 2
  const b = TUBO + 0.004
  return torno(
    perfil([
      [b - 0.03, 0.03], [b, 0.02], [b, -l + 0.02], [b + 0.012, -l], [COPA + 0.008, -l, 0.014], [COPA + 0.008, -l + 0.13, 0.012], [COPA - 0.012, -l + 0.16, 0.02],
      [COPA - 0.012, l - 0.16, 0.02], [COPA + 0.008, l - 0.13, 0.012], [COPA + 0.008, l, 0.014], [b + 0.012, l], [b, l - 0.02], [b, 0.04], [b - 0.03, 0.03],
    ]),
    144,
  )
}

// Codo: arco con una copa recta en cada extremo
function codo(grados) {
  const A = (grados * Math.PI) / 180
  const R = grados > 60 ? 0.46 : 0.62
  const L = 0.4
  // Coordenadas sobre el eje: distancia al eje y recorrido (0 en el centro del arco)
  const eje = (x, y, z) => {
    const px = x + R
    let a = Math.atan2(y, px)
    if (a < -Math.PI / 2 - 0.4) a += TAU
    if (a >= 0 && a <= A) return [Math.hypot(Math.hypot(px, y) - R, z), a > A / 2 ? (a - A) * R : -a * R]
    const c1 = [Math.hypot(x, z), -y]
    const [ca, sa] = [Math.cos(A), Math.sin(A)]
    const c2 = [Math.hypot(px * ca + y * sa - R, z), -px * sa + y * ca]
    if (a < 0 && c1[0] < R) return c1
    if (c2[1] > 0 && (c1[1] <= 0 || c2[0] < c1[0])) return c2
    return c1
  }
  const campo = (x, y, z) => {
    const [d, s] = eje(x, y, z)
    const cuerpo = comun(d - 0.338, s - L, 0.024)
    const copa = comun(comun(d - COPA - 0.006, s - L, 0.03), -0.015 - s, 0.03)
    let f = une(cuerpo, copa, 0.03)
    f = quita(f, d - 0.262, 0.024)
    f = quita(f, Math.max(d - TUBO - 0.004, 0.06 - s), 0.024)
    return f
  }
  const m = 0.5
  const ex = [0, -R + R * Math.cos(A) - L * Math.sin(A)]
  const ey = [-L, R * Math.sin(A) + L * Math.cos(A)]
  return deCampo(campo, [Math.min(...ex) - m, ey[0] - 0.06, -0.42], [m, Math.max(...ey) + (grados > 60 ? m : 0.36), 0.42], 0.0145)
}

function te() {
  const L = 0.74
  const campo = (x, y, z) => {
    const a = Math.hypot(y, z)
    const b = Math.hypot(x, z)
    const s = Math.abs(x)
    let f = Math.max(a - 0.338, s - L)
    f = une(f, Math.max(b - 0.338, y - L, -y), 0.05)
    f = une(f, comun(comun(a - COPA - 0.006, s - L, 0.03), L - 0.34 - s, 0.03), 0.03)
    f = une(f, comun(comun(b - COPA - 0.006, y - L, 0.03), L - 0.3 - y, 0.03), 0.03)
    f = quita(f, a - 0.262, 0.024)
    f = quita(f, Math.max(b - 0.262, -y), 0.024)
    f = quita(f, Math.max(a - TUBO - 0.004, L - 0.3 - s), 0.024)
    return quita(f, Math.max(b - TUBO - 0.004, L - 0.3 - y), 0.024)
  }
  return deCampo(campo, [-0.8, -0.42, -0.42], [0.8, 0.8, 0.42], 0.0145)
}

export function pvc() {
  const r = { 'pvc-tubo': tubo(2.6), 'pvc-union': union(0.78), 'pvc-codo90': codo(90), 'pvc-codo45': codo(45), 'pvc-te': te() }
  for (const g of Object.values(r)) hornear(g, { alcance: 1.6 })
  return r
}
