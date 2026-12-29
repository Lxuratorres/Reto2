// Bolsa de camiseta: dos láminas cosidas que se inflan y cuelgan de las asas.
// Las arrugas salen de una simulación de tela que no se estira.
import { geometria, hornear, suave } from './formas.mjs'

export function bolsa({ nx = 92, pasos = 340, vueltas = 20 } = {}) {
  const W = 1.62
  const H = 2.5
  const h = W / nx
  const ny = Math.round(H / h)
  const cuello = 1.62
  // Distancia al recorte entre las asas: el borde fino se corta después, píxel a píxel
  const corte = (x, y) => {
    const dy = cuello + 0.4 - y
    const dentro = y > cuello + 0.4 ? Math.abs(x) - 0.4 : Math.hypot(x, dy) - 0.4
    return dentro
  }
  const hueco = (x, y) => corte(x, y) < -1.6 * h
  const ids = [new Int32Array((nx + 1) * (ny + 1)).fill(-1), new Int32Array((nx + 1) * (ny + 1)).fill(-1)]
  const X = []
  let s = 7
  const azar = () => ((s = (s * 16807) % 2147483647) / 2147483647) - 0.5
  const en = (i, j) => i + (nx + 1) * j
  for (let c = 0; c < 2; c++)
    for (let j = 0; j <= ny; j++)
      for (let i = 0; i <= nx; i++) {
        const x = (i / nx - 0.5) * W
        const y = (j / ny) * H
        if (hueco(x, y)) continue
        // Abajo queda un dobladillo sellado de tres filas
        const borde = i === 0 || i === nx || j < 4 || j === ny
        if (c && borde) {
          ids[1][en(i, j)] = ids[0][en(i, j)]
          continue
        }
        ids[c][en(i, j)] = X.length / 3
        X.push(x, y, (c ? -1 : 1) * (borde ? 0 : 0.03) + azar() * 0.012)
      }
  const n = X.length / 3
  const p = Float64Array.from(X)
  const v = new Float64Array(p.length)
  const q = new Float64Array(p.length)
  const w = new Float64Array(n).fill(1)
  const R = []
  const tri = []
  for (let c = 0; c < 2; c++) {
    const g = (i, j) => (i < 0 || j < 0 || i > nx || j > ny ? -1 : ids[c][en(i, j)])
    const liga = (a, b, k) => a >= 0 && b >= 0 && a !== b && R.push([a, b, Math.hypot(X[a * 3] - X[b * 3], X[a * 3 + 1] - X[b * 3 + 1]), k])
    for (let j = 0; j <= ny; j++)
      for (let i = 0; i <= nx; i++) {
        const a = g(i, j)
        if (a < 0) continue
        liga(a, g(i + 1, j), 1)
        liga(a, g(i, j + 1), 1)
        liga(a, g(i + 1, j + 1), 0.6)
        liga(g(i + 1, j), g(i, j + 1), 0.6)
        if (g(i + 1, j) >= 0) liga(a, g(i + 2, j), 0.05)
        if (g(i, j + 1) >= 0) liga(a, g(i, j + 2), 0.05)
        const [b, d, e] = [g(i + 1, j), g(i, j + 1), g(i + 1, j + 1)]
        if (c && j < 3) continue
        if (b >= 0 && d >= 0 && e >= 0) c ? tri.push(a, d, b, b, d, e) : tri.push(a, b, d, b, e, d)
      }
  }
  // Orden revuelto para que las arrugas no sigan la rejilla
  for (let i = R.length - 1; i > 0; i--) {
    const k = Math.floor((azar() + 0.5) * i)
    ;[R[i], R[k]] = [R[k], R[i]]
  }
  const A = Int32Array.from(R, (r) => r[0])
  const B = Int32Array.from(R, (r) => r[1])
  const D = Float64Array.from(R, (r) => r[2])
  const K = Float64Array.from(R, (r) => r[3])
  // Las puntas de las asas quedan sujetas y se acercan un poco
  const meta = []
  for (let i = 0; i < n; i++)
    if (X[i * 3 + 1] > H - h * 0.5) {
      w[i] = 0
      const lado = Math.sign(X[i * 3])
      const d = Math.abs(X[i * 3]) - 0.6
      // El asa se frunce arriba, como cuando alguien la sostiene
      meta.push([i, lado * (0.4 + d * 0.42), H - 0.02 - d * d * 1.2, Math.sin(d * 30) * 0.05])
    }
  const dt = 1 / 60
  for (let paso = 0; paso < pasos; paso++) {
    const infla = Math.min(1, paso / 100)
    const F = new Float64Array(p.length)
    for (let t = 0; t < tri.length; t += 3) {
      const [a, b, c] = [tri[t] * 3, tri[t + 1] * 3, tri[t + 2] * 3]
      const [ux, uy, uz] = [p[b] - p[a], p[b + 1] - p[a + 1], p[b + 2] - p[a + 2]]
      const [vx, vy, vz] = [p[c] - p[a], p[c + 1] - p[a + 1], p[c + 2] - p[a + 2]]
      const m = (p[a + 1] + p[b + 1] + p[c + 1]) / 3
      const f = 3400 * infla * (1 - 0.93 * suave(1.0, 1.75, m)) * (0.75 + 0.35 * Math.sin(p[a] * 4 + m * 3))
      const k = [(uy * vz - uz * vy) * f, (uz * vx - ux * vz) * f, (ux * vy - uy * vx) * f]
      for (const o of [a, b, c]) for (let e = 0; e < 3; e++) F[o + e] += k[e]
    }
    for (let i = 0; i < n; i++)
      for (let e = 0; e < 3; e++) {
        const o = i * 3 + e
        q[o] = p[o]
        if (!w[i]) continue
        v[o] = (v[o] + (F[o] * 0.33 - (e === 1 ? 2.2 : 0)) * dt) * 0.965
        const l = 0.35 * h * 60
        v[o] = Math.max(-l, Math.min(l, v[o]))
        p[o] += v[o] * dt
      }
    const t = Math.min(1, paso / 160)
    for (const [i, x, y, z] of meta) {
      p[i * 3] = X[i * 3] + (x - X[i * 3]) * t
      p[i * 3 + 1] = X[i * 3 + 1] + (y - X[i * 3 + 1]) * t
      p[i * 3 + 2] = z * t
    }
    for (let r = 0; r < vueltas; r++)
      for (let c = 0; c < A.length; c++) {
        const a = A[c]
        const b = B[c]
        const wt = w[a] + w[b]
        if (!wt) continue
        const ia = a * 3
        const ib = b * 3
        const dx = p[ib] - p[ia]
        const dy = p[ib + 1] - p[ia + 1]
        const dz = p[ib + 2] - p[ia + 2]
        const l = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-9
        // Comprimirse cuesta menos que estirarse: así aparecen los pliegues
        const m = ((l - D[c]) / l / wt) * K[c] * (l < D[c] ? 0.5 : 1)
        p[ia] += dx * m * w[a]
        p[ia + 1] += dy * m * w[a]
        p[ia + 2] += dz * m * w[a]
        p[ib] -= dx * m * w[b]
        p[ib + 1] -= dy * m * w[b]
        p[ib + 2] -= dz * m * w[b]
      }
    for (let o = 0; o < p.length; o++) v[o] = (p[o] - q[o]) / dt
  }
  const g = geometria(Array.from(p), tri)
  hornear(g, { rayos: 40, alcance: 0.7 })
  for (let i = 0; i < n; i++) g.attributes.uv.setY(i, Math.min(1, Math.max(0, 0.5 + corte(X[i * 3], X[i * 3 + 1]))))
  return { 'bolsa-pelicula': g }
}
