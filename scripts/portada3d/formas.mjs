// Herramientas para modelar: superficies de revolución, mallas a partir de
// campos de distancia (formas que se funden entre sí) y sombra propia horneada.
import * as THREE from 'three'
import { MeshBVH } from 'three-mesh-bvh'

export const lim = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x))
export const suave = (a, b, x) => {
  const t = lim((x - a) / (b - a))
  return t * t * (3 - 2 * t)
}
export const une = (a, b, k) => {
  const h = lim(0.5 + (0.5 * (b - a)) / k)
  return b + (a - b) * h - k * h * (1 - h)
}
export const quita = (a, b, k) => -une(-a, b, k)
export const comun = (a, b, k) => -une(-a, -b, k)

// Perfil [radio, altura, redondeo] con las esquinas redondeadas y sus normales
export function perfil(puntos, r0 = 0.012, n = 5) {
  const P = puntos.map(([x, y, r = r0]) => ({ v: new THREE.Vector2(x, y), r }))
  const sale = []
  const normal = (d) => new THREE.Vector2(d.y, -d.x)
  for (let i = 0; i < P.length; i++) {
    const antes = P[i - 1]
    const sig = P[i + 1]
    const { v, r } = P[i]
    const d0 = antes && v.clone().sub(antes.v)
    const d1 = sig && sig.v.clone().sub(v)
    if (!d0 || !d1) {
      sale.push([v, normal((d1 || d0).clone().normalize())])
      continue
    }
    const l = Math.min(r, d0.length() * 0.48, d1.length() * 0.48)
    d0.normalize()
    d1.normalize()
    const a = v.clone().addScaledVector(d0, -l)
    const b = v.clone().addScaledVector(d1, l)
    for (let k = 0; k <= n; k++) {
      const t = k / n
      const p = a.clone().multiplyScalar((1 - t) ** 2).addScaledVector(v, 2 * t * (1 - t)).addScaledVector(b, t * t)
      const d = d0.clone().multiplyScalar(1 - t).addScaledVector(d1, t)
      sale.push([p, normal(d.normalize())])
    }
  }
  return sale
}

export function torno(per, seg = 128) {
  const pos = []
  const nor = []
  const idx = []
  per.forEach(([p, n], i) => {
    for (let j = 0; j <= seg; j++) {
      const a = (j / seg) * Math.PI * 2
      pos.push(p.x * Math.cos(a), p.y, p.x * Math.sin(a))
      nor.push(n.x * Math.cos(a), n.y, n.x * Math.sin(a))
      if (i && j) {
        const q = i * (seg + 1) + j
        idx.push(q, q - seg - 2, q - 1, q, q - seg - 1, q - seg - 2)
      }
    }
  })
  return geometria(pos, idx, nor)
}

export function geometria(pos, idx, nor) {
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setIndex(idx)
  if (nor) g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3))
  else g.computeVertexNormals()
  return g
}

// Superficie en rejilla: f(u, v) devuelve [x, y, z]; u da la vuelta completa
export function rejilla(f, nu, vs) {
  const pos = []
  const nor = []
  const idx = []
  const e = 1e-4
  const A = new THREE.Vector3()
  const B = new THREE.Vector3()
  const punto = (u, v) => new THREE.Vector3(...f(u, v))
  vs.forEach((v, i) => {
    for (let j = 0; j <= nu; j++) {
      const u = j / nu
      pos.push(...f(u, v))
      A.copy(punto(u + e, v)).sub(punto(u - e, v))
      B.copy(punto(u, Math.min(1, v + e))).sub(punto(u, Math.max(0, v - e)))
      const n = B.cross(A)
      if (n.lengthSq() < 1e-20) n.set(0, i ? 1 : -1, 0)
      nor.push(...n.normalize().toArray())
      if (i && j) {
        const q = i * (nu + 1) + j
        idx.push(q, q - nu - 2, q - 1, q, q - nu - 1, q - nu - 2)
      }
    }
  })
  return geometria(pos, idx, nor)
}

// Malla suave de un campo de distancia, con las normales exactas del campo
export function deCampo(f, [x0, y0, z0], [x1, y1, z1], paso) {
  const n = [x1 - x0, y1 - y0, z1 - z0].map((l) => Math.ceil(l / paso) + 1)
  const [nx, ny, nz] = n
  const id = (i, j, k) => i + nx * (j + ny * k)
  const val = new Float32Array(nx * ny * nz)
  for (let k = 0; k < nz; k++)
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) val[id(i, j, k)] = f(x0 + i * paso, y0 + j * paso, z0 + k * paso)
  const cual = new Int32Array(val.length).fill(-1)
  const pos = []
  const nor = []
  const idx = []
  const esq = [0, 1, 2, 3, 4, 5, 6, 7].map((c) => [c & 1, (c >> 1) & 1, c >> 2])
  const ar = []
  for (let a = 0; a < 8; a++) for (const b of [1, 2, 4]) if (!(a & b)) ar.push([a, a | b])
  const grad = (p, e) => [
    f(p[0] + e, p[1], p[2]) - f(p[0] - e, p[1], p[2]),
    f(p[0], p[1] + e, p[2]) - f(p[0], p[1] - e, p[2]),
    f(p[0], p[1], p[2] + e) - f(p[0], p[1], p[2] - e),
  ].map((v) => v / (2 * e))
  for (let k = 0; k < nz - 1; k++)
    for (let j = 0; j < ny - 1; j++)
      for (let i = 0; i < nx - 1; i++) {
        const v = esq.map(([a, b, c]) => val[id(i + a, j + b, k + c)])
        const dentro = v.filter((x) => x < 0).length
        if (!dentro || dentro === 8) continue
        const s = [0, 0, 0]
        let m = 0
        for (const [a, b] of ar) {
          if (v[a] < 0 === v[b] < 0) continue
          const t = v[a] / (v[a] - v[b])
          for (let q = 0; q < 3; q++) s[q] += esq[a][q] + (esq[b][q] - esq[a][q]) * t
          m++
        }
        const p = [x0 + (i + s[0] / m) * paso, y0 + (j + s[1] / m) * paso, z0 + (k + s[2] / m) * paso]
        for (let r = 0; r < 4; r++) {
          const g = grad(p, 1e-3)
          const l = g[0] ** 2 + g[1] ** 2 + g[2] ** 2 || 1
          const d = lim(f(...p) / l, -paso * 0.4, paso * 0.4)
          for (let q = 0; q < 3; q++) p[q] -= g[q] * d
        }
        const g = grad(p, 2.5e-3)
        const l = Math.hypot(...g) || 1
        cual[id(i, j, k)] = pos.length / 3
        pos.push(...p)
        nor.push(g[0] / l, g[1] / l, g[2] / l)
      }
  const cara = (a, b, c, d, vuelta) => (vuelta ? idx.push(a, c, b, a, d, c) : idx.push(a, b, c, a, c, d))
  for (let k = 1; k < nz - 1; k++)
    for (let j = 1; j < ny - 1; j++)
      for (let i = 1; i < nx - 1; i++) {
        const aqui = val[id(i, j, k)] < 0
        const c = (a, b, e) => cual[id(i - a, j - b, k - e)]
        if (aqui !== val[id(i + 1, j, k)] < 0) cara(c(0, 1, 1), c(0, 0, 1), c(0, 0, 0), c(0, 1, 0), !aqui)
        if (aqui !== val[id(i, j + 1, k)] < 0) cara(c(1, 0, 1), c(1, 0, 0), c(0, 0, 0), c(0, 0, 1), !aqui)
        if (aqui !== val[id(i, j, k + 1)] < 0) cara(c(1, 1, 0), c(0, 1, 0), c(0, 0, 0), c(1, 0, 0), !aqui)
      }
  return geometria(pos, idx, nor)
}

// Cuánto cielo ve cada punto (1 = todo). Se guarda en uv.x
export function hornear(g, { rayos = 72, alcance = 1.2, otras = [] } = {}) {
  const juntas = [g, ...otras].map((x) => {
    const c = new THREE.BufferGeometry()
    c.setAttribute('position', x.attributes.position.clone())
    c.setIndex(x.index.clone())
    return new MeshBVH(c)
  })
  const P = g.attributes.position
  const N = g.attributes.normal
  const uv = new Float32Array(P.count * 2)
  const rayo = new THREE.Ray()
  const q = new THREE.Quaternion()
  const arriba = new THREE.Vector3(0, 0, 1)
  const n = new THREE.Vector3()
  const dirs = Array.from({ length: rayos }, (_, i) => {
    const r = Math.sqrt((i + 0.5) / rayos)
    const a = i * 2.399963
    return new THREE.Vector3(r * Math.cos(a), r * Math.sin(a), Math.sqrt(1 - r * r))
  })
  for (let i = 0; i < P.count; i++) {
    n.fromBufferAttribute(N, i)
    q.setFromUnitVectors(arriba, n)
    let libre = 0
    for (const d of dirs) {
      rayo.direction.copy(d).applyQuaternion(q)
      rayo.origin.fromBufferAttribute(P, i).addScaledVector(n, 0.006)
      let cerca = alcance
      for (const b of juntas) {
        const h = b.raycastFirst(rayo, THREE.DoubleSide)
        if (h && h.distance < cerca) cerca = h.distance
      }
      libre += cerca / alcance
    }
    uv[i * 2] = libre / rayos
  }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2))
  return g
}
