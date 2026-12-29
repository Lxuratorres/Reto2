import * as THREE from 'three'
import { azar, cuerpo } from '../escenas/base'
import { botellita } from '../escenas/envases'
import { MAR } from './caribe'

const TAU = Math.PI * 2
const LARGO = TAU / 3 - 0.2
const RADIO = 1.92
const GIRO = new THREE.Matrix4().compose(
  new THREE.Vector3(0, -0.42, 0),
  new THREE.Quaternion().setFromEuler(new THREE.Euler(0.24, 0, 0.17)),
  new THREE.Vector3(1, 1, 1),
)
// Medio ancho de la flecha a lo largo de su recorrido
const ancho = (u) => (u < 0.72 ? 0.15 : 0.38 * (1 - (u - 0.72) / 0.28))

// Un punto de la flecha: u avanza, v va de borde a borde y w la separa del centro
function punto(out, arco, u, v, w = 0) {
  const a = -(arco * (TAU / 3) + u * LARGO)
  const l = v * ancho(u)
  const r = RADIO + l * 0.2 + w
  return out.set(Math.cos(a) * r, l * 0.98 - w * 0.2, Math.sin(a) * r)
}

function flecha(arco) {
  const n = 90
  const pos = []
  const idx = []
  const p = new THREE.Vector3()
  // Cuerpo y punta comparten recorrido, con un salto de ancho en la unión
  const us = []
  for (let i = 0; i <= n; i++) us.push([(i / n) * 0.7199, 1])
  for (let i = 0; i <= 30; i++) us.push([0.72 + (i / 30) * 0.28, 1])
  us.forEach(([u], i) => {
    // Seis lados: cara superior e inferior con canto redondeado
    for (const [v, w] of [[-1, 0], [-0.86, 0.022], [0.86, 0.022], [1, 0], [0.86, -0.022], [-0.86, -0.022]]) {
      punto(p, arco, u, v * 1.12, w)
      pos.push(p.x, p.y, p.z)
    }
    if (i < us.length - 1)
      for (let k = 0; k < 6; k++) {
        const [a, b] = [i * 6 + k, i * 6 + ((k + 1) % 6)]
        idx.push(a, b, a + 6, b, b + 6, a + 6)
      }
  })
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setIndex(idx)
  g.computeVertexNormals()
  return g
}

function escama() {
  const s = new THREE.Shape([[-0.5, -0.2], [-0.1, -0.45], [0.42, -0.3], [0.5, 0.12], [0.1, 0.42], [-0.36, 0.3]].map(([x, y]) => new THREE.Vector2(x, y)))
  const g = new THREE.ExtrudeGeometry(s, { depth: 0.08, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 1 })
  g.center()
  return g
}
const tapita = () =>
  cuerpo([[-0.25, 0.001], [-0.25, 0.42], [-0.18, 0.5], [0.22, 0.5], [0.25, 0.46], [0.25, 0.4], [-0.1, 0.38], [-0.12, 0.001]], {
    seg: 60, pasos: 1, arruga: (u) => Math.max(0, Math.sin(u * TAU * 20)) * 0.05,
  })

const suave = (t) => t * t * (3 - 2 * t)

// Botella entera, escamas trituradas y tapas nuevas: las tres vueltas del ciclo
export function crearAnillo() {
  const grupo = new THREE.Group()
  const movil = window.innerWidth < 900
  const r = azar(77)
  const flechas = new THREE.Group()
  const colores = ['#2fa392', '#6fb04f', '#f3ca4a']
  const tiras = colores.map((color, i) => {
    const m = new THREE.Mesh(flecha(i), new THREE.MeshPhysicalMaterial({ color, roughness: 0.42, emissive: color, emissiveIntensity: 0.16, clearcoat: 0.5, clearcoatRoughness: 0.12, side: THREE.DoubleSide }))
    flechas.add(m)
    return m
  })
  flechas.matrixAutoUpdate = false
  grupo.add(flechas)

  const partes = [
    [botellita(), 46, 0.23, ['#e4fbf4', '#a9e6da', '#ffffff', '#7fd0c2']],
    [escama(), movil ? 70 : 130, 0.115, ['#4d8f3d', '#8fcf6a', '#d8efc6', '#ce382e', '#ffffff']],
    [tapita(), movil ? 40 : 64, 0.12, ['#f3ca4a', '#ce382e', '#ffffff', '#eaa04f', '#4d8f3d']],
  ].map(([geo, n, tam, cs], arco) => {
    const m = new THREE.InstancedMesh(geo, new THREE.MeshPhysicalMaterial({ roughness: 0.3, clearcoat: 0.6 }), n)
    m.frustumCulled = false
    const c = new THREE.Color()
    m.userData.items = Array.from({ length: n }, (_, i) => {
      m.setColorAt(i, c.set(cs[Math.floor(r() * cs.length)]))
      const z = -11 + r() * 12.6
      const x = (r() - 0.5) * (9 - z * 0.95)
      return {
        arco, tam: tam * (0.8 + r() * 0.45), u: i / n, v: (r() * 2 - 1) * 0.8, w: 0.05 + r() * 0.07,
        eje: new THREE.Vector3(r() - 0.5, r() - 0.5, r() - 0.5).normalize(), fase: r() * TAU, vel: 0.3 + r() * 0.6,
        // Dónde queda flotando cuando nadie lo recoge
        mar: new THREE.Vector3(x, MAR, z), espera: r(), acostado: new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI / 2 + (r() - 0.5) * 0.4, r() * TAU, (r() - 0.5) * 0.5, 'YXZ')),
      }
    })
    grupo.add(m)
    return m
  })

  const [p, q, e, m4, rot] = [new THREE.Vector3(), new THREE.Quaternion(), new THREE.Vector3(), new THREE.Matrix4(), new THREE.Matrix4()]
  return {
    grupo,
    mover(t, mal) {
      rot.makeRotationY(-t * 0.1).premultiply(GIRO)
      flechas.matrix.copy(rot)
      flechas.matrixWorldNeedsUpdate = true
      const lleno = suave(THREE.MathUtils.clamp(1 - mal * 1.35, 0, 1))
      for (const s of tiras) {
        s.visible = lleno > 0.01
        s.geometry.setDrawRange(0, Math.floor((s.geometry.index.count * lleno) / 36) * 36)
      }
      for (const m of partes) {
        m.userData.items.forEach((o, i) => {
          const k = suave(THREE.MathUtils.clamp(mal * 1.7 - o.espera * 0.7, 0, 1))
          const u = (o.u + t * 0.03) % 1
          // Siempre sobre la cara de la flecha que mira hacia la cámara
          const cara = Math.sin(-(o.arco * (TAU / 3) + u * LARGO) + t * 0.1)
          punto(p, o.arco, u, o.v, o.w * THREE.MathUtils.clamp(cara * 4, -1, 1)).applyMatrix4(rot)
          const borde = Math.min(1, u * 12, (1 - u) * 9)
          q.setFromAxisAngle(o.eje, o.fase + t * o.vel)
          if (k > 0) {
            e.copy(o.mar)
            e.x += Math.sin(t * 0.13 + o.fase) * 0.18
            e.y += Math.sin(t * 1.1 + o.fase + e.x) * 0.022
            p.lerp(e, k)
            p.y += Math.sin(k * Math.PI) * 0.45
            q.slerp(o.acostado, k)
          }
          e.setScalar(o.tam * THREE.MathUtils.lerp(borde, 1.7, k))
          m.setMatrixAt(i, m4.compose(p, q, e))
        })
        m.instanceMatrix.needsUpdate = true
      }
    },
  }
}
