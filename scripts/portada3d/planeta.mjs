// Lo que acompaña al planeta: vegetación sobre los continentes, la caja de cartón y las hojas sueltas
import { readFileSync } from 'node:fs'
import * as THREE from 'three'
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { hornear } from './formas.mjs'
import { azar, cajaCarton, Taller } from './maquetas.mjs'

const RAD = Math.PI / 180
export const punto = (lon, lat, r = 1) =>
  new THREE.Vector3(r * Math.cos(lat * RAD) * Math.cos(lon * RAD), r * Math.sin(lat * RAD), -r * Math.cos(lat * RAD) * Math.sin(lon * RAD))

// Contornos de los países: vienen como diferencias de 1/20 de grado
export function contornos() {
  return JSON.parse(readFileSync('public/monitor/mundo.json', 'utf8')).flatMap(([, polis]) =>
    polis.map((anillos) =>
      anillos.map((d) => {
        let [x, y] = [0, 0]
        const r = []
        for (let i = 0; i < d.length; i += 2) r.push([(x += d[i]) / 20, (y += d[i + 1]) / 20])
        return r
      }),
    ),
  )
}
function dentro(anillo, lon, lat) {
  let si = false
  for (let i = 0, j = anillo.length - 1; i < anillo.length; j = i++) {
    const [xi, yi] = anillo[i]
    const [xj, yj] = anillo[j]
    if (yi > lat !== yj > lat && lon < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) si = !si
  }
  return si
}

export function bosque() {
  const tierra = contornos()
  const enTierra = (lon, lat) => tierra.some(([fuera]) => dentro(fuera, lon, lat))
  const r = azar(77)
  const t = new Taller()
  const copa = mergeVertices(new THREE.IcosahedronGeometry(1, 1).deleteAttribute('normal').deleteAttribute('uv'))
  const puestos = []
  for (let i = 0; i < 9000 && puestos.length < 190; i++) {
    const lat = Math.asin(r() * 1.75 - 0.85) / RAD
    const lon = r() * 360 - 180
    // Selva cerca del ecuador, bosques al norte; desiertos y hielo quedan libres
    const verde = Math.abs(lat) < 16 ? 1 : lat > 38 && lat < 62 ? 0.45 : 0.18
    if (r() > verde || !enTierra(lon, lat)) continue
    if (![[2, 0], [-2, 0], [0, 2], [0, -2]].every(([a, b]) => enTierra(lon + a, lat + b))) continue
    const p = punto(lon, lat, 1)
    if (puestos.some((q) => q.distanceTo(p) < 0.05)) continue
    puestos.push(p)
    const s = 0.011 + r() * 0.011
    const giro = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), p)
    for (const [y, k] of [[0.9, 1], [1.9, 0.68]]) {
      const g = copa.clone().scale(s * k, s * k * 0.95, s * k)
      g.translate(0, s * y, 0)
      g.applyQuaternion(giro)
      g.translate(p.x, p.y, p.z)
      g.computeVertexNormals()
      t.pon(g, ['#3c8a34', '#2f7a31', '#57a544'][Math.floor(r() * 3)], 0.75)
    }
  }
  return t.fundir({ rayos: 24, alcance: 0.12 })
}

export function carton() {
  const t = new Taller()
  t.en({ pos: [0, -0.2, 0] }, () => cajaCarton(t, 1))
  return t.fundir({ rayos: 72, alcance: 0.4 })
}

// Hoja con nervio, doblada y curva
export function hojita() {
  const pos = []
  const idx = []
  const [n, m] = [16, 6]
  for (let i = 0; i <= n; i++) {
    const u = i / n
    const w = 0.27 * Math.sin(Math.PI * u ** 0.8) ** 0.85
    for (let j = 0; j <= m; j++) {
      const v = (j / m) * 2 - 1
      pos.push((u - 0.5) * 1, Math.abs(v) * w * 0.38 - 0.26 * (u - 0.5) ** 2 + 0.02 * Math.cos(u * 40) * Math.abs(v), v * w)
      if (i && j) {
        const q = i * (m + 1) + j
        idx.push(q, q - m - 2, q - 1, q, q - m - 1, q - m - 2)
      }
    }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setIndex(idx)
  g.computeVertexNormals()
  hornear(g, { rayos: 8, alcance: 0.01 })
  return g
}
