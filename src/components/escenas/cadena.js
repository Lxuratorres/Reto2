import * as THREE from 'three'
import { azar, crearLienzo, cuerpo, malla } from './base'
import { botellita } from './envases'

const TAU = Math.PI * 2
const R = 2.75
const TERCIO = TAU / 3

const mate = (color, extra) => new THREE.MeshStandardMaterial({ color, roughness: 0.62, ...extra })

const caja = (w, h, d, mat, x = 0, y = 0, z = 0) => malla(new THREE.BoxGeometry(w, h, d), mat, x, y + h / 2, z)
const cilindro = (r, h, mat, x = 0, y = 0, z = 0, r2 = r) => malla(new THREE.CylinderGeometry(r2, r, h, 40), mat, x, y + h / 2, z)

// Barra redonda entre dos puntos
function barra(a, b, r, mat) {
  const p = new THREE.Vector3(...a)
  const q = new THREE.Vector3(...b)
  const m = malla(new THREE.CapsuleGeometry(r, p.distanceTo(q), 6, 16), mat)
  m.position.copy(p).add(q).multiplyScalar(0.5)
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), q.sub(p).normalize())
  return m
}

function monton(n, geo, colores, tam, donde, semilla) {
  const r = azar(semilla)
  const m = new THREE.InstancedMesh(geo, mate('#ffffff', { roughness: 0.35 }), n)
  const o = new THREE.Object3D()
  const c = new THREE.Color()
  for (let i = 0; i < n; i++) {
    o.position.set(...donde(r, i / n))
    o.rotation.set(r() * 6, r() * 6, r() * 6)
    o.scale.setScalar(tam * (0.8 + r() * 0.4))
    o.updateMatrix()
    m.setMatrixAt(i, o.matrix)
    m.setColorAt(i, c.set(colores[Math.floor(r() * colores.length)]))
  }
  return m
}
// Montículo sobre una base redonda o rectangular
const cerro = (x, y, z, rx, rz, h) => (r) => {
  const a = r() * TAU
  const d = Math.sqrt(r())
  return [x + Math.cos(a) * d * rx, y + (1 - d * d) * h * (0.35 + r() * 0.65), z + Math.sin(a) * d * rz]
}

/* ---------- Personas ---------- */
function persona({ piel, camisa, pantalon, chaleco, gorra, casco, manos }) {
  const g = new THREE.Group()
  const mPiel = mate(piel, { roughness: 0.55 })
  const mCamisa = mate(camisa)
  const mPant = mate(pantalon)
  const bota = mate('#2b2b28')
  for (const x of [-0.085, 0.085]) {
    const z = x > 0 ? 0.07 : -0.06
    g.add(barra([x, 0.52, 0], [x * 1.15, 0.1, z], 0.068, mPant))
    const b = malla(new THREE.CapsuleGeometry(0.055, 0.1, 6, 14), bota, x * 1.15, 0.05, z + 0.04)
    b.rotation.x = Math.PI / 2
    g.add(b)
  }
  const torso = [[0.46, 0.001], [0.46, 0.12, 0.09], [0.52, 0.155, 0.11], [0.72, 0.165, 0.11], [0.9, 0.175, 0.1], [0.97, 0.12, 0.08], [1.0, 0.05]]
  g.add(malla(cuerpo(torso, { seg: 40 }), mCamisa))
  if (chaleco) {
    g.add(malla(cuerpo(torso, { v0: 1.6, v1: 4.75, fuera: 0.014, seg: 40 }), mate(chaleco)))
    const cinta = mate('#fffbe8', { roughness: 0.3, emissive: '#fff3c0', emissiveIntensity: 0.25 })
    g.add(malla(cuerpo(torso, { v0: 2.35, v1: 2.6, fuera: 0.022, seg: 40 }), cinta))
    g.add(malla(cuerpo(torso, { v0: 3.1, v1: 3.35, fuera: 0.022, seg: 40 }), cinta))
  }
  g.add(cilindro(0.05, 0.1, mPiel, 0, 0.97))
  const cabeza = malla(new THREE.SphereGeometry(0.135, 32, 24), mPiel, 0, 1.17)
  cabeza.scale.set(0.92, 1.08, 0.96)
  g.add(cabeza)
  for (const x of [-0.048, 0.048]) g.add(malla(new THREE.SphereGeometry(0.014, 10, 8), bota, x, 1.165, 0.122))
  g.add(malla(new THREE.SphereGeometry(0.02, 10, 8), mPiel, 0, 1.14, 0.132))
  const tela = mate(gorra || casco, { roughness: casco ? 0.3 : 0.7 })
  const copa = malla(new THREE.SphereGeometry(0.147, 32, 16, 0, TAU, 0, Math.PI / 2), tela, 0, 1.2, -0.005)
  g.add(copa)
  const ala = malla(new THREE.CylinderGeometry(0.115, 0.115, 0.016, 32), tela, 0, 1.206, 0.1)
  if (casco) {
    ala.scale.set(1.45, 1, 1.45)
    ala.position.z = 0.01
  }
  g.add(ala)
  // Brazos: hombro, codo y mano
  manos.forEach(({ codo, mano }, i) => {
    const x = i ? 0.185 : -0.185
    g.add(barra([x, 0.89, 0], codo, 0.052, mCamisa), barra(codo, mano, 0.04, mPiel))
    g.add(malla(new THREE.SphereGeometry(0.052, 16, 12), mate('#e8e2d2'), ...mano))
  })
  return g
}

function isla(color, borde) {
  const g = new THREE.Group()
  g.add(malla(cuerpo([[-0.34, 0.001], [-0.34, 0.75], [-0.26, 1], [-0.08, 1.17], [-0.03, 1.2]], { seg: 96 }), mate(borde)))
  g.add(malla(cuerpo([[-0.05, 1.2], [-0.02, 1.21], [0, 1.185], [0, 0.001]], { seg: 96 }), mate(color)))
  return g
}

const COLORES = ['#dff2ea', '#8fd0c4', '#4d8f3d', '#f3ca4a', '#ce382e', '#ffffff']

/* ---------- Playa: el reciclador con su carreta ---------- */
function reciclador() {
  const g = isla('#efdcae', '#c9ae78')
  // Orilla: el mar entra por un lado
  const mar = new THREE.Shape()
  mar.absarc(0, 0, 1.18, 2.35, 4.35, false)
  mar.bezierCurveTo(-0.55, -0.5, -0.45, -0.25, -0.72, 0.05)
  mar.bezierCurveTo(-0.95, 0.35, -0.65, 0.55, -0.83, 0.84)
  const agua = malla(new THREE.ShapeGeometry(mar, 40), new THREE.MeshPhysicalMaterial({ color: '#4fae9e', roughness: 0.12, clearcoat: 1 }), 0, 0.012)
  agua.rotation.x = -Math.PI / 2
  g.add(agua)

  const yo = persona({
    piel: '#8a5636', camisa: '#fef7e6', pantalon: '#39566b', chaleco: '#4d8f3d', gorra: '#f3ca4a',
    manos: [
      { codo: [-0.27, 0.72, 0.12], mano: [-0.2, 0.66, 0.34] },
      { codo: [0.27, 0.72, 0.12], mano: [0.2, 0.66, 0.34] },
    ],
  })
  yo.position.set(-0.42, 0, 0.12)
  yo.rotation.y = Math.PI / 2 - 0.35
  g.add(yo)

  const c = new THREE.Group()
  const madera = mate('#a8703c')
  const metal = mate('#4b4f49', { metalness: 0.4, roughness: 0.4 })
  c.add(caja(0.86, 0.05, 0.6, madera, 0.08, 0.3))
  for (const z of [-0.29, 0.29]) c.add(caja(0.86, 0.24, 0.035, madera, 0.08, 0.35, z), barra([-0.35, 0.36, z * 0.72], [-0.76, 0.66, z * 0.72], 0.02, metal))
  for (const x of [-0.34, 0.5]) c.add(caja(0.035, 0.24, 0.6, madera, x, 0.35))
  for (const z of [-0.35, 0.35]) {
    const llanta = malla(new THREE.TorusGeometry(0.2, 0.038, 14, 40), mate('#2b2b28'), 0.12, 0.24, z)
    c.add(llanta)
    for (let i = 0; i < 4; i++) {
      const rayo = barra([0.12, 0.05, z], [0.12, 0.43, z], 0.009, metal)
      const eje = new THREE.Group()
      eje.position.set(0.12, 0.24, 0)
      rayo.position.set(0, 0, z)
      eje.add(rayo)
      eje.rotation.z = (i * Math.PI) / 4
      c.add(eje)
    }
  }
  c.add(monton(70, botellita(), COLORES, 0.27, cerro(0.08, 0.42, 0, 0.36, 0.24, 0.5), 5))
  const saco = cuerpo([[0, 0.001], [0, 0.17], [0.06, 0.23], [0.3, 0.22], [0.42, 0.12], [0.46, 0.05], [0.54, 0.1]], {
    seg: 60, arruga: (u, y) => 0.05 * Math.sin(u * TAU * 7 + y * 12) + 0.03 * Math.sin(u * TAU * 3),
  })
  c.position.set(0.42, 0, -0.16)
  c.rotation.y = 0.35
  g.add(c)
  g.add(malla(saco, mate('#fef7e6'), 0.16, 0, 0.78), malla(saco, mate('#7ab06a'), 0.62, 0, 0.62))
  // Lo que todavía falta por recoger
  g.add(monton(16, botellita(), COLORES, 0.24, (r) => [-0.72 + r() * 0.35, 0.06, -0.75 + r() * 1.5], 21))
  return g
}

/* ---------- Bodega: el centro de acopio ---------- */
function acopio() {
  const g = isla('#d5d8cd', '#8c9483')
  const poste = mate('#335f2b')
  for (const x of [-0.82, 0.82]) for (const z of [-0.72, -0.05]) g.add(cilindro(0.032, z < -0.5 ? 1.38 : 1.2, poste, x, 0, z))
  // Techo de zinc ondulado
  const zinc = new THREE.PlaneGeometry(1.95, 1.05, 160, 1)
  const p = zinc.attributes.position
  for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin(p.getX(i) * 52) * 0.017)
  zinc.computeVertexNormals()
  const techo = malla(zinc, mate('#4d8f3d', { side: THREE.DoubleSide, metalness: 0.25, roughness: 0.45 }), 0, 1.31, -0.39)
  techo.rotation.x = -Math.PI / 2 + 0.26
  g.add(techo)

  // Un cajón por material
  const cajones = [['#f3ca4a', ['#dff2ea', '#bfe5da', '#ffffff']], ['#ce382e', ['#ce382e', '#eaa04f', '#f3ca4a']], ['#528844', ['#4d8f3d', '#7ab06a', '#c5dbbe']]]
  cajones.forEach(([color, dentro], i) => {
    const x = (i - 1) * 0.54
    const m = mate(color, { roughness: 0.4 })
    g.add(caja(0.46, 0.05, 0.5, m, x, 0, -0.42))
    for (const d of [-0.22, 0.22]) g.add(caja(0.03, 0.42, 0.5, m, x + d, 0, -0.42))
    for (const z of [-0.66, -0.18]) g.add(caja(0.46, 0.42, 0.03, m, x, 0, z))
    g.add(monton(34, botellita(), dentro, 0.25, cerro(x, 0.34, -0.42, 0.16, 0.18, 0.24), 31 + i))
  })

  // Báscula con un saco encima
  const metal = mate('#5b615a', { metalness: 0.5, roughness: 0.35 })
  g.add(caja(0.5, 0.07, 0.42, metal, 0.52, 0, 0.42), cilindro(0.02, 0.62, metal, 0.74, 0.05, 0.42))
  const reloj = malla(new THREE.CylinderGeometry(0.13, 0.13, 0.05, 40), mate('#fef7e6'), 0.74, 0.74, 0.42)
  reloj.rotation.x = Math.PI / 2
  const aguja = caja(0.012, 0.09, 0.012, mate('#ce382e'), 0.74, 0.74, 0.45)
  aguja.rotation.z = -0.6
  g.add(reloj, aguja)
  const saco = cuerpo([[0, 0.001], [0, 0.14], [0.05, 0.19], [0.26, 0.18], [0.36, 0.09], [0.4, 0.04], [0.46, 0.08]], { seg: 60, arruga: (u, y) => 0.05 * Math.sin(u * TAU * 7 + y * 12) })
  g.add(malla(saco, mate('#fef7e6'), 0.48, 0.07, 0.42))

  // Pacas listas para vender
  ;[['#8fd0c4', -0.72, 0, 0.42], ['#f3ca4a', -0.72, 0.27, 0.42]].forEach(([c, x, y, z], i) => {
    const paca = caja(0.4, 0.26, 0.32, mate(c, { roughness: 0.8 }), x, y, z)
    g.add(paca, monton(40, new THREE.BoxGeometry(0.5, 0.2, 0.35), [c, '#ffffff', c], 0.16, (r) => [x + (r() - 0.5) * 0.36, y + 0.03 + r() * 0.2, z + (r() - 0.5) * 0.3], 51 + i))
    for (const d of [-0.1, 0.1]) g.add(caja(0.018, 0.29, 0.36, metal, x + d, y - 0.012, z))
  })

  const yo = persona({
    piel: '#a86f48', camisa: '#335f2b', pantalon: '#474a45', chaleco: '#f3ca4a', gorra: '#ffffff',
    manos: [
      { codo: [-0.25, 0.7, 0.1], mano: [-0.09, 0.74, 0.26] },
      { codo: [0.27, 0.72, 0.08], mano: [0.14, 0.76, 0.27] },
    ],
  })
  const tabla = caja(0.24, 0.02, 0.3, mate('#a8703c'), 0.02, 0.75, 0.32)
  tabla.rotation.x = 0.5
  const hoja = caja(0.2, 0.006, 0.25, mate('#ffffff'), 0.02, 0.772, 0.325)
  hoja.rotation.x = 0.5
  yo.add(tabla, hoja)
  yo.position.set(-0.08, 0, 0.5)
  yo.rotation.y = 0.35
  g.add(yo)
  return g
}

/* ---------- Fábrica: la empresa que compra ---------- */
function empresa() {
  const g = isla('#a9cd9b', '#4d7d42')
  const muro = mate('#fef7e6')
  const verde = mate('#4d8f3d')
  const luz = mate('#ffe9a8', { emissive: '#ffcf5c', emissiveIntensity: 0.55, roughness: 0.2 })
  // Nave con techo en diente de sierra
  const perfil = new THREE.Shape()
  perfil.moveTo(-0.75, 0)
  perfil.lineTo(-0.75, 0.66)
  for (let i = 0; i < 3; i++) {
    perfil.lineTo(-0.75 + i * 0.42, 0.92)
    perfil.lineTo(-0.75 + (i + 1) * 0.42, 0.66)
  }
  perfil.lineTo(0.51, 0)
  g.add(malla(new THREE.ExtrudeGeometry(perfil, { depth: 0.72, bevelEnabled: false }), muro, 0, 0, -0.86))
  for (let i = 0; i < 3; i++) {
    const t = caja(0.5, 0.03, 0.78, verde, -0.54 + i * 0.42, 0.785, -0.5)
    t.rotation.z = -0.555
    g.add(t)
    g.add(caja(0.2, 0.17, 0.02, luz, -0.56 + i * 0.32, 0.38, -0.13))
  }
  g.add(caja(0.26, 0.42, 0.02, verde, 0.32, 0, -0.13))
  // Silos para el material triturado
  const metal = mate('#dfe5dc', { metalness: 0.35, roughness: 0.3 })
  for (const [x, z, h] of [[0.76, -0.56, 0.98], [0.86, -0.17, 0.78]]) {
    g.add(malla(cuerpo([[0, 0.17], [h, 0.17], [h + 0.02, 0.18], [h + 0.14, 0.07], [h + 0.16, 0.001]], { seg: 48 }), metal, x, 0, z))
    for (const k of [0.3, 0.65]) g.add(malla(new THREE.CylinderGeometry(0.176, 0.176, 0.03, 48), verde, x, h * k, z))
  }
  // Banda: entra material triturado y salen envases nuevos
  const oscuro = mate('#474a45')
  g.add(caja(1.25, 0.05, 0.26, oscuro, 0.1, 0.24, 0.32))
  for (const x of [-0.42, 0.1, 0.62]) for (const z of [0.22, 0.42]) g.add(cilindro(0.018, 0.25, metal, x, 0, z))
  const banda = new THREE.Group()
  const nuevos = ['#7ab06a', '#f3ca4a', '#7ab06a', '#fef7e6', '#7ab06a']
  const frasco = cuerpo([[0, 0.001], [0, 0.07], [0.02, 0.08], [0.17, 0.08], [0.21, 0.05], [0.25, 0.05], [0.25, 0.001]], { seg: 28 })
  nuevos.forEach((c) => banda.add(malla(frasco, mate(c, { roughness: 0.3 }), 0, 0.29, 0.32)))
  g.add(banda)
  g.userData.banda = banda
  // Costales de pellets
  g.add(monton(260, new THREE.SphereGeometry(0.5, 8, 6), ['#7ab06a', '#4d8f3d', '#c5dbbe'], 0.05, cerro(-0.62, 0.02, 0.62, 0.27, 0.22, 0.24), 71))

  const yo = persona({
    piel: '#7b4a2e', camisa: '#39566b', pantalon: '#39566b', chaleco: '#eaa04f', casco: '#f3ca4a',
    manos: [
      { codo: [-0.27, 0.7, 0.05], mano: [-0.17, 0.62, 0.2] },
      { codo: [0.27, 0.74, 0.1], mano: [0.17, 0.86, 0.28] },
    ],
  })
  yo.add(malla(frasco, mate('#7ab06a', { roughness: 0.3 }), 0.17, 0.88, 0.32))
  yo.position.set(0.22, 0, 0.72)
  yo.rotation.y = -0.2
  g.add(yo)
  return g
}

export function crearCadena({ canvas, marco, actor, quieto, onElegir }) {
  let actual = actor
  let meta = -actor * TERCIO
  let giro = meta + (quieto ? 0 : 0.9)
  let suelto = true

  const base = crearLienzo({
    canvas,
    marco,
    altura: 0.36,
    medio: [2.35, 1.42],
    cuadro,
    arrastrar({ dx, fin, total }) {
      if (!fin) {
        suelto = false
        giro += dx * 0.006
        return
      }
      suelto = true
      // Al soltar se queda la isla más cercana en el sentido del gesto
      const k = Math.round(-giro / TERCIO + (Math.abs(total) > 40 ? -Math.sign(total) * 0.32 : 0))
      meta = -k * TERCIO
      onElegir(((k % 3) + 3) % 3)
    },
  })
  const { escena, renderer } = base
  escena.environmentIntensity = 0.62
  // Al fondo las islas se funden con el crema del apartado
  escena.fog = new THREE.Fog('#fef7e6', 1, 100)
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = THREE.PCFShadowMap

  const sol = new THREE.DirectionalLight('#fff0cf', 2.6)
  sol.position.set(-3.5, 6, 4.5)
  sol.castShadow = true
  sol.shadow.mapSize.set(2048, 2048)
  Object.assign(sol.shadow.camera, { left: -4.5, right: 4.5, top: 4.5, bottom: -4.5, near: 1, far: 18 })
  sol.shadow.normalBias = 0.02
  const contra = new THREE.DirectionalLight('#cfeac2', 1.2)
  contra.position.set(4, 2, -4)
  escena.add(sol, contra)

  const mundo = new THREE.Group()
  // El centro del carrusel queda atrás: la isla elegida ocupa el centro del marco
  mundo.position.set(0, -0.62, -R)
  escena.add(mundo)
  const islas = [reciclador(), acopio(), empresa()]
  islas.forEach((g, i) => {
    g.position.set(Math.sin(i * TERCIO) * R, 0, Math.cos(i * TERCIO) * R)
    g.rotation.y = i * TERCIO
    g.traverse((o) => {
      if (o.isMesh) o.castShadow = o.receiveShadow = true
    })
    mundo.add(g)
  })

  /* ---------- Órbita: lo que un actor entrega al siguiente ---------- */
  const oro = new THREE.MeshBasicMaterial({ color: '#c79a1f', transparent: true, opacity: 0.75 })
  for (const [r, g] of [[R, 0.012], [R + 0.13, 0.004], [R - 0.13, 0.004]]) {
    const m = malla(new THREE.TorusGeometry(r, g, 8, 200), oro, 0, -0.16)
    m.rotation.x = Math.PI / 2
    mundo.add(m)
  }
  const viajeros = []
  const tramos = [
    [botellita(), COLORES, 0.32],
    [new THREE.BoxGeometry(0.62, 0.42, 0.5), ['#8fd0c4', '#f3ca4a', '#ce382e'], 0.34],
    [cuerpo([[-0.35, 0.001], [-0.35, 0.22], [-0.28, 0.26], [0.2, 0.26], [0.3, 0.17], [0.42, 0.17], [0.42, 0.001]], { seg: 28 }), ['#7ab06a', '#4d8f3d', '#f3ca4a'], 0.36],
  ]
  tramos.forEach(([geo, cs, tam], k) => {
    for (let i = 0; i < 6; i++) {
      const m = malla(geo, mate(cs[i % cs.length], { roughness: 0.3 }))
      m.castShadow = true
      m.userData = { k, f: i / 6, tam, lado: Math.sin(i * 2.4) * 0.12 }
      mundo.add(m)
      viajeros.push(m)
    }
  })

  function cuadro(dt, t) {
    if (suelto) giro += (meta - giro) * (quieto ? 1 : 1 - Math.exp(-dt * 4.2))
    mundo.rotation.y = giro
    escena.fog.near = base.camara.position.length() + 0.6
    escena.fog.far = escena.fog.near + R * 2.6
    islas.forEach((g, i) => {
      const cerca = (Math.cos(giro + i * TERCIO) + 0.5) / 1.5
      g.position.y = quieto ? 0 : Math.sin(t * 0.8 + i * 2) * 0.03
      g.scale.setScalar(0.8 + 0.2 * Math.max(0, cerca))
    })
    const reloj = quieto ? 0 : t
    for (const m of viajeros) {
      const { k, f, tam, lado } = m.userData
      const u = (f + reloj * 0.05) % 1
      const a = (k + u) * TERCIO
      m.position.set(Math.sin(a) * (R + lado), 0.05 + Math.sin(u * Math.PI) * 0.42, Math.cos(a) * (R + lado))
      m.scale.setScalar(tam * THREE.MathUtils.clamp(Math.sin(u * Math.PI) * 3 - 1, 0.001, 1))
      m.rotation.set(reloj * 0.7 + f * 9, reloj * 0.5 + f * 5, 0)
    }
    islas[2].userData.banda.children.forEach((m, i) => {
      m.position.x = -0.46 + ((i / 5 + reloj * 0.06) % 1) * 1.12
    })
  }

  let cerrado = false
  const listo = renderer.compileAsync(escena, base.camara).then(() => {
    if (!cerrado) base.empezar()
    return !cerrado
  })
  return {
    listo,
    actor(i) {
      if (i === actual && suelto && Math.abs(meta - giro) < 0.01) return
      actual = i
      // Camino más corto alrededor de la órbita
      const d = ((((-i * TERCIO - meta) % TAU) + TAU * 1.5) % TAU) - TAU / 2
      meta += d
    },
    async cerrar() {
      cerrado = true
      await listo.catch(() => {})
      base.cerrar()
    },
  }
}
