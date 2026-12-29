import * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js'
import { ligero, version } from '../../utils/equipo'
import { crearEntorno, maqueta } from '../portada/materiales'
import { crearLienzo, cuerpo, malla } from './base'
import { botellita } from './envases'

const TAU = Math.PI * 2
const R = 2.3
// Las mismas maquetas de la portada, más el reciclador en la playa
const ISLAS = [
  ['ecosistema', 'comunidad'],
  ['playa', 'playa'],
  ['ecosistema', 'recicladores'],
  ['ecosistema', 'empresas'],
]
const PARTE = TAU / ISLAS.length
const mate = (color, extra) => new THREE.MeshStandardMaterial({ color, roughness: 0.62, ...extra })
const AZULES = ['#dff3fa', '#a6d5e2', '#7cc3ea', '#ffffff']

async function cargarIslas() {
  const cargador = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
  const archivos = [...new Set(ISLAS.map(([a]) => a))]
  const glbs = await Promise.all(archivos.map((a) => cargador.loadAsync(`/portada3d/${a}${version()}.glb`)))
  return ISLAS.map(([a, nombre]) => {
    const m = glbs[archivos.indexOf(a)].scene.getObjectByName(nombre)
    m.material = maqueta({ vertexColors: true })
    m.castShadow = m.receiveShadow = true
    const g = new THREE.Group()
    g.add(m)
    return g
  })
}

export async function crearCadena({ canvas, marco, actor, quieto, onElegir, onLento }) {
  const islas = await cargarIslas()
  let actual = actor
  let meta = -actor * PARTE
  let giro = meta + (quieto ? 0 : 0.9)
  let suelto = true

  const base = crearLienzo({
    canvas,
    marco,
    altura: 0.3,
    medio: [2.72, 1.5],
    cuadro,
    onLento,
    arrastrar({ dx, fin, total }) {
      if (!fin) {
        suelto = false
        giro += dx * 0.006
        return
      }
      suelto = true
      // Al soltar se queda la isla más cercana en el sentido del gesto
      const k = Math.round(-giro / PARTE + (Math.abs(total) > 40 ? -Math.sign(total) * 0.32 : 0))
      meta = -k * PARTE
      onElegir(((k % ISLAS.length) + ISLAS.length) % ISLAS.length)
    },
  })
  const { escena, renderer } = base
  // Misma luz de estudio que la portada
  const estudio = crearEntorno(renderer)
  escena.environment = estudio.texture
  escena.environmentIntensity = 0.8
  // Al fondo las islas se funden con el verde del apartado
  escena.fog = new THREE.Fog('#d6e8cb', 1, 100)
  renderer.shadowMap.enabled = !ligero
  renderer.shadowMap.type = THREE.PCFShadowMap

  const sol = new THREE.DirectionalLight('#fff6e0', 2.7)
  sol.position.set(-3.6, 6, 6)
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
  islas.forEach((g, i) => {
    g.position.set(Math.sin(i * PARTE) * R, 0, Math.cos(i * PARTE) * R)
    g.rotation.y = i * PARTE
    mundo.add(g)
  })

  /* ---------- Órbita: lo que un actor entrega al siguiente ---------- */
  for (const [r, g, opacity] of [[R, 0.018, 1], [R, 0.07, 0.25]]) {
    const luz = new THREE.MeshBasicMaterial({ color: '#8fe04a', transparent: true, opacity, depthWrite: false, toneMapped: false })
    const m = malla(new THREE.TorusGeometry(r, g, 8, 200), luz, 0, -0.16)
    m.rotation.x = Math.PI / 2
    mundo.add(m)
  }
  const viajeros = []
  const paca = new THREE.BoxGeometry(0.62, 0.42, 0.5)
  const frasco = cuerpo([[-0.35, 0.001], [-0.35, 0.22], [-0.28, 0.26], [0.2, 0.26], [0.3, 0.17], [0.42, 0.17], [0.42, 0.001]], { seg: 28 })
  const tramos = [
    [botellita(), AZULES, 0.32],
    [botellita(), [...AZULES, '#5fae47', '#f5ce4b'], 0.32],
    [paca, ['#a6d5e2', '#f5ce4b', '#8fcf83'], 0.34],
    [frasco, ['#3fa34a', '#f5ce4b', '#f7f8f4'], 0.36],
  ]
  tramos.forEach(([geo, cs, tam], k) => {
    for (let i = 0; i < 4; i++) {
      const m = malla(geo, mate(cs[i % cs.length], { roughness: 0.3 }))
      m.castShadow = true
      m.userData = { k, f: i / 4, tam, lado: Math.sin(i * 2.4) * 0.12 }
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
      const cerca = Math.cos(giro + i * PARTE)
      g.position.y = quieto ? 0 : Math.sin(t * 0.8 + i * 2) * 0.03
      g.scale.setScalar(1.18 * (0.68 + 0.32 * Math.max(0, cerca)))
    })
    const reloj = quieto ? 0 : t
    for (const m of viajeros) {
      const { k, f, tam, lado } = m.userData
      const u = (f + reloj * 0.05) % 1
      const a = (k + u) * PARTE
      m.position.set(Math.sin(a) * (R + lado), 0.05 + Math.sin(u * Math.PI) * 0.42, Math.cos(a) * (R + lado))
      m.scale.setScalar(tam * THREE.MathUtils.clamp(Math.sin(u * Math.PI) * 3 - 1, 0.001, 1))
      m.rotation.set(reloj * 0.7 + f * 9, reloj * 0.5 + f * 5, 0)
    }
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
      const d = ((((-i * PARTE - meta) % TAU) + TAU * 1.5) % TAU) - TAU / 2
      meta += d
    },
    async cerrar() {
      cerrado = true
      await listo.catch(() => {})
      base.cerrar()
      estudio.dispose()
    },
  }
}
