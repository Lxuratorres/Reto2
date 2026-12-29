import * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js'
import { ACTORES, ALTO, ANGULOS, DESCANSO, DIST, enVuelta, ESCALA, FIN_VIAJE, PLANETA, VIAJE } from './composicion'
import { exigirTarjeta, vigilar } from '../../utils/ritmo'
import { aire, corriente, crearEntorno, mancha, maqueta, planeta, transparente } from './materiales'

const TAU = Math.PI * 2
const NOMBRES = ['comunidad', 'recicladores', 'empresas']
const azar = (s) => () => (s = (s * 16807) % 2147483647) / 2147483647

// Curva de la vuelta completa, partiendo de la comunidad
class Vuelta extends THREE.Curve {
  constructor(fuera = 1) {
    super()
    this.fuera = fuera
  }
  getPoint(u, p = new THREE.Vector3()) {
    return p.set(...enVuelta(90 + u * 360, this.fuera))
  }
  getPointAt(u, p) {
    return this.getPoint(u, p)
  }
}
const CORTES = ANGULOS.map((a) => (a - 90) / 360)

export async function crearEstudio(canvas, { ligero = false, modesto = false, version = '', exigir = false, avisar = () => {} } = {}) {
  // La descarga corre a la vez que se prepara la luz
  const archivos = Promise.all([
    new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(`/portada3d/ecosistema${version}.glb`),
    new THREE.ImageBitmapLoader().setOptions({ imageOrientation: 'flipY', colorSpaceConversion: 'none' }).loadAsync('/portada3d/tierra.webp'),
  ])
  archivos.catch(() => {})
  // «exigir»: sin tarjeta gráfica de verdad falla, y la portada se queda con la foto
  const gl = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance', failIfMajorPerformanceCaveat: exigir })
  if (exigir) exigirTarjeta(gl)
  gl.debug.checkShaderErrors = import.meta.env.DEV
  gl.toneMapping = THREE.NeutralToneMapping
  gl.setClearColor(0, 0)
  // En equipos modestos basta la sombra horneada en los modelos
  gl.shadowMap.enabled = !ligero
  gl.shadowMap.type = THREE.PCFShadowMap

  const escena = new THREE.Scene()
  const camara = new THREE.PerspectiveCamera(12, 1, 8, 60)
  const entorno = crearEntorno(gl)
  escena.environment = entorno.texture
  escena.environmentIntensity = 0.8

  const [glb, mapa] = await archivos
  const piezas = {}
  glb.scene.traverse((o) => {
    if (o.isMesh) piezas[o.name] = o
  })
  // Las piezas comprimidas traen su propia escala: siempre se envuelven en un grupo
  const viste = (nombre, material, sombra = true) => {
    const m = piezas[nombre].clone()
    m.material = material
    m.castShadow = m.receiveShadow = sombra
    return m
  }

  const sol = new THREE.DirectionalLight('#fff6e0', 2.7)
  sol.position.set(-5.2, 8, 9)
  sol.castShadow = !ligero
  sol.shadow.mapSize.setScalar(2048)
  sol.shadow.normalBias = 0.018
  sol.shadow.bias = -0.0004
  sol.shadow.radius = 4
  sol.shadow.autoUpdate = false
  Object.assign(sol.shadow.camera, { left: -4.2, right: 4.2, top: 4.2, bottom: -4.2, near: 1, far: 24 })
  const contra = new THREE.DirectionalLight('#d8f5c4', 1.1)
  contra.position.set(6, 3, -6)
  escena.add(sol, contra)

  const mundo = new THREE.Group()
  const capaPlaneta = new THREE.Group()
  const capaActores = new THREE.Group()
  mundo.add(capaPlaneta, capaActores)
  escena.add(mundo)
  const plano = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2)
  const suelo = (padre, x, y, z, w, d, fuerza) => {
    const s = new THREE.Mesh(plano, mancha('#1f4a22', fuerza))
    s.position.set(x, y, z)
    s.scale.set(w, 1, d)
    s.renderOrder = -5
    padre.add(s)
    return s
  }

  /* ---------- Planeta ---------- */
  const { pos, radio } = PLANETA
  const textura = new THREE.Texture(mapa)
  textura.wrapS = THREE.RepeatWrapping
  textura.flipY = false
  textura.anisotropy = 4
  textura.generateMipmaps = true
  textura.minFilter = THREE.LinearMipmapLinearFilter
  textura.needsUpdate = true
  const eje = new THREE.Group()
  eje.position.set(...pos)
  eje.scale.setScalar(radio)
  const globo = new THREE.Group()
  eje.add(globo)
  capaPlaneta.add(eje)
  const tierra = new THREE.Mesh(new THREE.SphereGeometry(1, ligero ? 128 : 220, ligero ? 64 : 110), planeta(textura))
  tierra.castShadow = tierra.receiveShadow = true
  globo.add(tierra)
  const verdes = maqueta({ vertexColors: true })
  const bosque = new THREE.Group()
  bosque.scale.setScalar(1.018)
  bosque.add(viste('bosque', verdes, !ligero))
  globo.add(bosque)
  const halo = new THREE.Mesh(new THREE.SphereGeometry(1.06, 96, 48), aire())
  halo.renderOrder = 3
  eje.add(halo)
  suelo(capaPlaneta, 0, pos[1] - 2.35, 0.2, 5.2, 3.2, 0.3)

  // Cartagena, marcada sobre el globo
  const [lon, lat] = [-75.5 * (Math.PI / 180), 10.4 * (Math.PI / 180)]
  const norte = new THREE.Vector3(Math.cos(lat) * Math.cos(lon), Math.sin(lat), -Math.cos(lat) * Math.sin(lon))
  const marca = new THREE.Group()
  marca.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), norte)
  marca.position.copy(norte).multiplyScalar(1.02)
  const oro = new THREE.MeshStandardMaterial({ color: '#f5b921', emissive: '#f5a800', emissiveIntensity: 0.45, roughness: 0.3 })
  const chinche = new THREE.Mesh(new THREE.SphereGeometry(0.034, 24, 16), oro)
  chinche.position.y = 0.115
  const aguja = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.002, 0.1, 16), oro)
  aguja.position.y = 0.055
  const onda = new THREE.Mesh(new THREE.RingGeometry(0.8, 1, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ffd84d', transparent: true, depthWrite: false, toneMapped: false }))
  onda.position.y = 0.012
  marca.add(chinche, aguja, onda)
  globo.add(marca)

  /* ---------- Vuelta luminosa y enlaces con el planeta ---------- */
  const uT = { value: 0 }
  const uSel = { value: new THREE.Vector3() }
  const luces = { uT, uSel }
  const cortes = CORTES.slice(1)
  const lineaDe = (curva, grueso, opciones, orden) => {
    const m = new THREE.Mesh(new THREE.TubeGeometry(curva, opciones.tramos ?? 260, grueso, 10, false), corriente(luces, { cortes, ...opciones }))
    m.renderOrder = orden
    capaPlaneta.add(m)
  }
  lineaDe(new Vuelta(), 0.019, {}, 2)
  lineaDe(new Vuelta(), 0.085, { halo: true }, 1)
  const hilos = []
  ACTORES.forEach((a, i) => {
    // Un hilo de cada actor al planeta
    const centro = new THREE.Vector3(...pos)
    const desde = new THREE.Vector3(...a)
    const borde = centro.clone().sub(desde).setY(0).setLength(0.95)
    desde.add(borde).y -= 0.22
    const llega = desde.clone().sub(centro).normalize().multiplyScalar(radio * 1.03).add(centro)
    const curva = new THREE.QuadraticBezierCurve3(desde, desde.clone().lerp(llega, 0.5).add(new THREE.Vector3(0, i ? -0.2 : 0, 0)), llega)
    const u = { uT, uSel: { value: new THREE.Vector3() } }
    const m = new THREE.Mesh(new THREE.TubeGeometry(curva, 40, 0.0085, 8), corriente(u, { cortes: [0, 0], pulsos: 1.6 }))
    m.renderOrder = 2
    m.userData = { u, i }
    capaPlaneta.add(m)
    hilos.push(m)
  })
  // Órbita fina que abraza el planeta
  const orbita = new THREE.Group()
  orbita.position.set(...pos)
  orbita.rotation.set(0.42, 0, -0.42)
  const aro = new THREE.Mesh(new THREE.TorusGeometry(1.62, 0.0075, 8, 220).rotateX(Math.PI / 2), corriente({ uT, uSel: { value: new THREE.Vector3() } }, { pulsos: 3 }))
  aro.renderOrder = 2
  orbita.add(aro)
  capaPlaneta.add(orbita)

  /* ---------- Actores ---------- */
  const actores = NOMBRES.map((nombre, i) => {
    const g = new THREE.Group()
    g.position.set(...ACTORES[i])
    const brillo = { value: 0 }
    // Onda que sale de la plataforma al elegirla
    const latido = new THREE.Mesh(new THREE.RingGeometry(0.94, 1, 96).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#d9ff9a', transparent: true, opacity: 0, depthWrite: false, toneMapped: false }))
    latido.position.y = -0.12
    const cuerpo = new THREE.Group()
    cuerpo.scale.setScalar(ESCALA)
    const luz = new THREE.MeshBasicMaterial({ color: '#b6f56a', toneMapped: false })
    const anillo = new THREE.Mesh(new THREE.TorusGeometry(0.972, 0.014, 10, 120).rotateX(Math.PI / 2), luz)
    anillo.position.y = -0.152
    const resplandor = new THREE.Mesh(plano, mancha('#c9ff7d', 0.4, 1.2))
    resplandor.position.y = -0.2
    resplandor.scale.setScalar(2.9)
    resplandor.renderOrder = -4
    cuerpo.add(viste(nombre, maqueta({ vertexColors: true }, brillo)), anillo, resplandor, latido)
    g.add(cuerpo)
    capaActores.add(g)
    const sombra = suelo(capaActores, ACTORES[i][0], ACTORES[i][1] - 1.02, ACTORES[i][2], 2.7, 2.1, i ? 0.32 : 0)
    return { g, cuerpo, brillo, luz, resplandor, sombra, latido, sel: 0, pulso: 9 }
  })

  /* ---------- Lo que viaja por la vuelta ---------- */
  const sueltos = []
  const suelta = (padre, hijos, p, giro, escala, centro = 0) => {
    const g = new THREE.Group()
    const c = new THREE.Group()
    c.position.y = -centro
    c.add(...hijos)
    g.add(c)
    g.position.set(...p)
    g.rotation.set(...giro)
    g.scale.setScalar(escala)
    padre.add(g)
    sueltos.push({ g, p, giro, escala, fase: sueltos.length * 1.7 })
    return sueltos.at(-1)
  }
  const pet = transparente('#c4e6f5')
  const tapa = new THREE.MeshPhysicalMaterial({ color: '#1766c4', roughness: 0.32, clearcoat: 0.4 })
  const blanco = new THREE.MeshPhysicalMaterial({ color: '#fbfcf8', roughness: 0.34, clearcoat: 0.45, clearcoatRoughness: 0.2 })
  const botella = [viste('pet-cuerpo', pet), viste('pet-tapa', tapa)]
  botella[0].receiveShadow = false
  botella[0].renderOrder = 4
  const laBotella = suelta(capaPlaneta, botella, [-1.98, 0.82, 0.1], [0.1, 0.3, 0.3], 0.7, 1.2)
  const elGalon = suelta(capaPlaneta, ['pead-cuerpo', 'pead-tapa', 'pead-tapa-aro'].map((n) => viste(n, blanco)), [2.05, 0.72, 0.1], [0.08, -0.45, -0.2], 0.56, 1.3)
  const laCaja = suelta(capaPlaneta, [viste('carton', maqueta({ vertexColors: true }))], [-2.82, 0.42, 0.1], [0.42, 0.55, 0.2], 0.72)

  const r = azar(29)
  const O = new THREE.Object3D()
  const tinte = new THREE.Color()
  const enjambre = (geo, mat, colores, n) => {
    const m = new THREE.InstancedMesh(geo, mat, n)
    m.castShadow = !ligero
    m.frustumCulled = false
    for (let i = 0; i < n; i++) m.setColorAt(i, tinte.set(colores[i % colores.length]))
    capaPlaneta.add(m)
    return m
  }
  // Escamas de plástico lavado: así se ve el material recuperado antes de fundirlo
  const escama = new THREE.IcosahedronGeometry(1, 0).scale(1, 0.32, 0.78)
  const facetas = new THREE.MeshPhysicalMaterial({ roughness: 0.12, flatShading: true, transparent: true, opacity: 0.86 })
  const AZULES = ['#3f8fd6', '#dff3fa', '#7cc3ea', '#2f9e62', '#ffffff', '#1f6fc2', '#a9e0c4']
  const nubes = ligero ? 34 : 74
  const nube = enjambre(escama, facetas, AZULES, nubes)
  const datosNube = Array.from({ length: nubes }, () => ({ a: r() * TAU, r: 1.5 + r() ** 1.6 * 0.62, y: (r() - 0.5) * 0.34, s: 0.024 + r() ** 2 * 0.052, v: 0.6 + r() * 0.7, g: r() * 6 }))
  // Tramo 1: residuos separados. Tramo 2: escamas que se funden en pellets. Tramo 3: envases nuevos
  const perfilFrasco = [[0.001, 0], [0.19, 0], [0.22, 0.03], [0.22, 0.5], [0.2, 0.6], [0.09, 0.7], [0.09, 0.8], [0.11, 0.8], [0.11, 0.92], [0.001, 0.92]].map(([x, y]) => new THREE.Vector2(x, y - 0.46))
  const frasco = new THREE.LatheGeometry(perfilFrasco, 24)
  const tramos = [
    [frasco, transparente('#9fd8ee', 0.4), ['#ffffff'], 6, 0.27],
    [escama, facetas, AZULES, 26, 0.05],
    [new THREE.SphereGeometry(0.8, 10, 7), new THREE.MeshPhysicalMaterial({ roughness: 0.28, clearcoat: 0.5 }), ['#2f9440', '#5fbf4a', '#a8dc7a'], 26, 0.05],
    [frasco, new THREE.MeshPhysicalMaterial({ roughness: 0.3, clearcoat: 0.5 }), ['#2f9440', '#f3c02f', '#f7f8f4'], 6, 0.25],
  ].map(([geo, mat, cs, n, s], j) => ({ m: enjambre(geo, mat, cs, n), n, s, k: [0, 1, 1, 2][j], pellet: j === 2, d: Array.from({ length: n }, () => [r(), (r() - 0.5) * 2, r() * 6]) }))
  // Las mismas piezas, ya fundidas
  tramos[2].d = tramos[1].d
  tramos[0].m.renderOrder = 4

  /* ---------- El viaje de un residuo ---------- */
  // Residuo → escamas → materia prima → producto nuevo. Se turnan la botella, la caja y el galón
  const grumo = new THREE.SphereGeometry(1, 12, 8)
  const pellet = new THREE.MeshPhysicalMaterial({ roughness: 0.28, clearcoat: 0.5 })
  const V = ligero ? 34 : 60
  const escamas = enjambre(escama, facetas, AZULES, V)
  const pellets = enjambre(grumo, pellet, ['#3fa34a'], V)
  const datosViaje = Array.from({ length: V }, (_, i) => {
    const y = 1 - (2 * (i + 0.5)) / V
    const h = Math.sqrt(1 - y * y)
    const q = 0.55 + r() * 0.45
    return { d: [Math.cos(i * 2.4) * h * q, y * q, Math.sin(i * 2.4) * h * q], s: 0.034 + r() * 0.03, atraso: (r() - 0.5) * 0.12, g: r() * 6 }
  })
  const curva = (ps, y0 = 0.5) => new THREE.LatheGeometry(ps.map(([x, y]) => new THREE.Vector2(x, y - y0)), 48)
  const brillante = (color) => new THREE.MeshPhysicalMaterial({ color, roughness: 0.24, clearcoat: 0.6, clearcoatRoughness: 0.14 })
  const opaco = (color) => new THREE.MeshStandardMaterial({ color, roughness: 0.78 })
  const nuevo = (...mallas) => {
    const g = new THREE.Group()
    g.add(...mallas)
    g.traverse((o) => o.isMesh && (o.castShadow = !ligero))
    g.visible = false
    capaPlaneta.add(g)
    return g
  }
  const sello = (color, x, y, z, r) => {
    const m = new THREE.Mesh(new THREE.TorusGeometry(r, r * 0.21, 8, 32, 5.2), color)
    m.position.set(x, y, z)
    return m
  }
  const verde = brillante('#35a24a')
  const botellaNueva = nuevo(
    new THREE.Mesh(curva([[0.001, 0], [0.18, 0], [0.205, 0.012], [0.215, 0.04], [0.215, 0.2], [0.21, 0.56], [0.2, 0.64], [0.165, 0.72], [0.11, 0.78], [0.085, 0.82], [0.082, 0.87]]), verde),
    new THREE.Mesh(curva([[0.217, 0.18], [0.219, 0.19], [0.216, 0.5], [0.213, 0.51]]), opaco('#f7f8ee')),
    new THREE.Mesh(curva([[0.001, 0.86], [0.1, 0.86], [0.106, 0.87], [0.104, 0.97], [0.095, 0.985], [0.001, 0.985]]), brillante('#f5ce4b')),
    sello(verde, 0, -0.15, 0.217, 0.066),
  )
  // Caja cerrada, con cinta y sello
  const cinta = new THREE.Mesh(new THREE.BoxGeometry(0.115, 0.565, 0.565), opaco('#3fa34a'))
  const cajaNueva = nuevo(new THREE.Mesh(new THREE.BoxGeometry(0.74, 0.55, 0.55), opaco('#d3a566')), cinta, sello(opaco('#7d5a30'), 0.23, -0.1, 0.276, 0.066), sello(opaco('#7d5a30'), -0.23, -0.1, 0.276, 0.066))
  // Matera con su planta
  const hojasMatera = Array.from({ length: 9 }, (_, i) => {
    const h = new THREE.Group()
    const lamina = viste('hojita', new THREE.MeshStandardMaterial({ color: i % 2 ? '#4fa838' : '#6fbf45', roughness: 0.45, side: THREE.DoubleSide }))
    lamina.position.x += 0.26
    const dobla = new THREE.Group()
    dobla.rotation.z = 0.62 + (i % 3) * 0.3
    dobla.scale.setScalar(0.62)
    dobla.add(lamina)
    h.rotation.y = i * 2.4
    h.position.y = 0.08
    h.add(dobla)
    return h
  })
  const materaNueva = nuevo(
    new THREE.Mesh(curva([[0.001, 0], [0.19, 0], [0.205, 0.015], [0.27, 0.4], [0.31, 0.4], [0.315, 0.415], [0.315, 0.49], [0.305, 0.5], [0.27, 0.5], [0.26, 0.44]], 0.42), brillante('#f5ce4b')),
    new THREE.Mesh(new THREE.CircleGeometry(0.265, 32).rotateX(-Math.PI / 2).translate(0, 0.03, 0), opaco('#5a3d28')),
    ...hojasMatera,
  )

  // Llegada: encima del centro de acopio, por delante del techo
  const llegada = new THREE.Vector3(...enVuelta(217)).add(new THREE.Vector3(0, 1.38, 0.75))
  const cruza = (p, alto, frente) => (va) =>
    new THREE.Vector3(...p).lerp(llegada, va).add(new THREE.Vector3(0, alto * Math.sin(Math.PI * va), frente * Math.sin(Math.PI * va)))
  const MATERIALES = [
    {
      residuo: laBotella, producto: botellaNueva, trozos: AZULES, prima: ['#2f9440', '#5fbf4a', '#3fa34a', '#a8dc7a'],
      ruta: (va) => vAng(133 + (217 - 133) * va, 1 - 0.2 * Math.sin(Math.PI * va)).add(new THREE.Vector3(0, 1.38 * va, 0.75 * va)),
    },
    { residuo: laCaja, producto: cajaNueva, trozos: ['#c69a63', '#d8b27c', '#b38750'], prima: ['#ead9b8', '#e0c99f', '#f1e6cf'], ruta: cruza(laCaja.p, 0.45, 0.5) },
    // El galón está al otro lado: cruza por delante del planeta
    { residuo: elGalon, producto: materaNueva, trozos: ['#ffffff', '#eef3ee', '#dfe8e2'], prima: ['#f5ce4b', '#ffe07a', '#f7f8ee'], ruta: cruza(elGalon.p, 0.25, 1.7) },
  ]
  const alistar = (k) => {
    viaje.cual = k
    const { trozos, prima } = MATERIALES[k]
    for (let i = 0; i < V; i++) {
      escamas.setColorAt(i, tinte.set(trozos[i % trozos.length]))
      pellets.setColorAt(i, tinte.set(prima[i % prima.length]))
    }
    escamas.instanceColor.needsUpdate = pellets.instanceColor.needsUpdate = true
  }
  // t: segundo del viaje en curso, o -1; espera: lo que falta para el siguiente
  const viaje = { t: -1, etapa: -1, cual: 0, espera: Infinity }
  const nubeViaje = new THREE.Vector3()
  const vAng = (a, fuera = 1) => new THREE.Vector3(...enVuelta(a, fuera))

  function moverViaje(suave) {
    const v = viaje.t
    const andando = v >= 0
    escamas.visible = pellets.visible = andando && v > 5 && v < 12.4
    const { residuo, producto: envaseNuevo, ruta: camino } = MATERIALES[viaje.cual]
    for (const { producto } of MATERIALES) producto.visible = producto === envaseNuevo && andando && v > 12 && v < 16.2
    if (!andando) return
    const cual = VIAJE.findLastIndex(([desde]) => v >= desde)
    const etapa = v >= FIN_VIAJE ? -1 : cual
    if (etapa !== viaje.etapa) {
      viaje.etapa = etapa
      if (etapa >= 0) actores[VIAJE[etapa][1]].pulso = 0
      avisar({ etapa, material: viaje.cual })
    }
    // 1. El residuo se señala, y 2. llega al centro de acopio
    const { g, p, escala } = residuo
    const llama = suave(v, 0.4, 1) * (1 - suave(v, 2.6, 3.2)) * (0.07 + 0.05 * Math.sin(v * 5))
    const va = suave(v, 3, 5)
    const vuelve = suave(v, 15.4, 16.5)
    if (v < 6) {
      const ruta = camino(va)
      const entra = suave(va, 0, 0.35)
      g.position.set(p[0], g.position.y, p[2]).lerp(ruta, entra)
      g.rotation.z += va * 5.2
      g.scale.setScalar(Math.max(0.0001, escala * (1 + llama) * (1 - va * 0.45) * (1 - suave(v, 5, 5.35))))
    } else g.scale.setScalar(Math.max(0.0001, escala * vuelve))
    // Las escamas estallan, viajan juntas y se vuelven pellets al llegar a la planta
    if (escamas.visible) {
      const abre = suave(v, 5, 5.9)
      const cambia = suave(v, 9.6, 10.8)
      const entraPlanta = suave(v, 11.5, 12.3)
      datosViaje.forEach((d, i) => {
        const anda = suave(v, 6.6 + d.atraso * 3, 9.5 + d.atraso * 3)
        const alto = 1.38 * (1 - anda) + 0.02 * Math.sin(anda * Math.PI) + 1.28 * suave(anda, 0.55, 1)
        nubeViaje.copy(vAng(217 + (323 - 217) * anda))
        const radio = (0.08 + 0.42 * abre) * (1 - 0.42 * Math.sin(anda * Math.PI)) * (1 - cambia * 0.35) * (1 - entraPlanta)
        const gira = v * 0.9 + d.g * 0.15
        const [x, y, z] = d.d
        O.position.set(
          nubeViaje.x + (x * Math.cos(gira) - z * Math.sin(gira)) * radio,
          nubeViaje.y + alto + y * radio - entraPlanta * 0.75,
          nubeViaje.z + 0.75 * (1 - anda) + 0.5 * anda + (x * Math.sin(gira) + z * Math.cos(gira)) * radio,
        )
        O.rotation.set(d.g + v * 1.4, d.g * 2 + v, d.g)
        const s = d.s * suave(v, 5, 5.3) * (1 - entraPlanta)
        O.scale.setScalar(Math.max(0.0001, s * (1 - cambia)))
        O.updateMatrix()
        escamas.setMatrixAt(i, O.matrix)
        O.scale.setScalar(Math.max(0.0001, s * 0.72 * cambia))
        O.updateMatrix()
        pellets.setMatrixAt(i, O.matrix)
      })
      escamas.instanceMatrix.needsUpdate = pellets.instanceMatrix.needsUpdate = true
    }
    // 4. Sale el envase nuevo y vuelve a la comunidad
    if (envaseNuevo.visible) {
      const sube = suave(v, 12.1, 13)
      const anda = suave(v, 12.9, 15.3)
      const llega = suave(v, 15.3, 16)
      envaseNuevo.position.copy(vAng(323 + (442 - 323) * anda, 1 + 0.12 * Math.sin(anda * Math.PI)))
      // Salen por delante de lo que flota a la derecha
      envaseNuevo.position.y += 0.35 + sube * 0.95 * (1 - anda) + anda * 0.35 - llega * 0.2
      envaseNuevo.position.z += 0.75
      envaseNuevo.rotation.set(0.12, v * 1.5, -0.16 + 0.3 * Math.sin(anda * Math.PI))
      envaseNuevo.scale.setScalar(Math.max(0.0001, 0.86 * sube * (1 - anda * 0.3) * (1 - llega)))
    }
    if (v >= FIN_VIAJE) {
      viaje.t = -1
      viaje.espera = DESCANSO
      alistar((viaje.cual + 1) % MATERIALES.length)
    }
  }

  /* ---------- Hojas ---------- */
  const N = ligero ? 7 : 12
  const lamina = piezas.hojita
  const geoHoja = lamina.geometry.clone()
  lamina.updateMatrix()
  geoHoja.applyMatrix4(lamina.matrix)
  const hojas = enjambre(geoHoja, new THREE.MeshStandardMaterial({ roughness: 0.42, side: THREE.DoubleSide }), ['#4fa838', '#6fbf45', '#3d8f33'], N)
  const datosHojas = [[-3.1, 1.3, 0.4], [3.2, 1.75, -0.4], [-2.6, -0.62, 0.9], [3.25, 0.1, 0.5], [1.55, 2.05, -0.6], [-1.35, 2.1, -0.4], [2.85, -0.75, 0.9], [-3.2, 0.15, -0.3], [0.75, -2.35, 1.4], [-0.9, -2.5, 1.2], [2.55, 2.3, -1], [-2.5, 2.2, -0.9]]
    .map((p) => ({ p, s: 0.27 + r() * 0.14, g: [r() * 6, r() * 6, r() * 6], f: r() * 6 }))

  /* ---------- Movimiento ---------- */
  let t = 0
  const suave = THREE.MathUtils.smoothstep
  function mover() {
    uT.value = t
    globo.rotation.y = -0.22 + t * 0.055
    eje.rotation.z = -0.12
    eje.position.y = pos[1] + Math.sin(t * 0.5) * 0.03
    const f = (t * 0.45) % 1
    onda.scale.setScalar(0.03 + f * 0.13)
    onda.material.opacity = (1 - f) * 0.95
    const algoElegido = Math.max(...actores.map((a) => a.sel))
    actores.forEach((a, i) => {
      const b = Math.sin(t * 0.7 + i * 2.1)
      a.g.position.y = ACTORES[i][1] + b * 0.035 + a.sel * 0.05
      a.cuerpo.scale.setScalar(ESCALA * (1 + a.sel * 0.075))
      // El elegido se ilumina; los demás bajan un poco para dejarlo ver
      a.brillo.value = a.sel * 0.26 - (algoElegido - a.sel) * 0.1
      const w = Math.min(1, a.pulso / 0.9)
      a.latido.scale.setScalar(1 + (1 - (1 - w) ** 3) * 0.42)
      a.latido.material.opacity = (1 - w) ** 1.6 * 0.95
      const pulso = 0.5 + 0.5 * Math.sin(t * 1.8 - i * 2.1)
      a.luz.color.setRGB(0.42 + 0.3 * pulso + a.sel * 0.4, 0.86 + 0.2 * pulso + a.sel * 0.3, 0.14 + 0.16 * pulso + a.sel * 0.4)
      a.resplandor.material.uniforms.uF.value = 0.16 + pulso * 0.12 + a.sel * 0.62
      a.sombra.scale.x = 2.7 - b * 0.08
      uSel.value.setComponent(i, a.sel)
    })
    for (const h of hilos) h.userData.u.uSel.value.x = actores[h.userData.i].sel
    for (const { g, p, giro, fase } of sueltos) {
      g.position.x = p[0]
      g.position.z = p[2]
      g.position.y = p[1] + Math.sin(t * 0.62 + fase) * 0.06
      g.rotation.set(giro[0] + Math.sin(t * 0.41 + fase) * 0.06, giro[1] + Math.sin(t * 0.3 + fase) * 0.22, giro[2] + Math.sin(t * 0.5 + fase) * 0.05)
    }
    orbita.updateMatrix()
    const e = orbita.matrix
    datosNube.forEach((d, i) => {
      const a = d.a + t * 0.09 * d.v
      O.position.set(Math.cos(a) * d.r, d.y + Math.sin(t * 0.5 + d.g) * 0.03, Math.sin(a) * d.r)
      O.rotation.set(d.g + t * 0.4 * d.v, d.g * 2 + t * 0.3, d.g)
      O.scale.setScalar(d.s)
      O.updateMatrix()
      nube.setMatrixAt(i, O.matrix.premultiply(e))
    })
    nube.instanceMatrix.needsUpdate = true
    for (const { m, n, s, k, d, pellet: fundido } of tramos) {
      const [a, b] = [CORTES[k], CORTES[k + 1] ?? 1]
      d.forEach(([al, lado, giro], i) => {
        const u = (i / n + al * (0.6 / n) + t * 0.035) % 1
        O.position.set(...enVuelta(90 + (a + (b - a) * u) * 360, 1 + lado * (k === 1 ? 0.045 : 0.02)))
        O.position.y += lado * (k === 1 ? 0.07 : 0.05) + 0.05
        O.rotation.set(giro + t * 0.5, giro * 2 + t * 0.35, giro)
        // Nace en un actor y se entrega en el siguiente
        O.scale.setScalar(s * (k === 1 ? 0.6 + al * 0.9 : 1) * Math.max(0.001, suave(u, 0.12, 0.24) * (1 - suave(u, 0.76, 0.88)) * (k !== 1 ? 1 : fundido ? suave(u, 0.5, 0.58) : 1 - suave(u, 0.5, 0.58))))
        O.updateMatrix()
        m.setMatrixAt(i, O.matrix)
      })
      m.instanceMatrix.needsUpdate = true
    }
    for (let i = 0; i < N; i++) {
      const { p, s, g, f: fase } = datosHojas[i]
      O.position.set(p[0] + Math.sin(t * 0.33 + fase) * 0.1, p[1] + Math.sin(t * 0.47 + fase * 2) * 0.13, p[2])
      O.rotation.set(g[0] + Math.sin(t * 0.6 + fase) * 0.4, g[1] + t * 0.12, g[2] + Math.cos(t * 0.45 + fase) * 0.35)
      O.scale.setScalar(s)
      O.updateMatrix()
      hojas.setMatrixAt(i, O.matrix)
    }
    hojas.instanceMatrix.needsUpdate = true
    moverViaje(suave)
  }

  /* ---------- Cámara y bucle ---------- */
  let vista = null
  let raf = 0
  let cuadro = 0
  let antes = 0
  let elegido = -1
  let quieto = false
  let activo = false
  let alListo = null
  const mira = { x: 0, y: 0, mx: 0, my: 0 }

  function encuadrar() {
    const { w, h, cx, cy, px } = vista
    camara.fov = (2 * Math.atan(h / 2 / px / DIST) * 180) / Math.PI
    camara.aspect = w / h
    const [a, b] = [ALTO + mira.y * 0.045, mira.x * 0.075]
    camara.position.set(Math.sin(b) * Math.cos(a) * DIST, Math.sin(a) * DIST, Math.cos(b) * Math.cos(a) * DIST)
    camara.lookAt(0, 0, 0)
    camara.setViewOffset(w, h, w / 2 - cx, h / 2 - cy, w, h)
  }

  function dibujar() {
    mover()
    encuadrar()
    // Todo se mueve despacio: las sombras se rehacen un cuadro sí y otro no
    sol.shadow.needsUpdate = quieto || cuadro++ % 2 === 0
    gl.render(escena, camara)
  }

  // Si el equipo no alcanza, baja la nitidez y luego las sombras; si ni así puede, deja la escena quieta
  const nitidez = (k) => () => {
    vista.dpr = Math.max(0.75, Math.min(vista.dpr, 1.5) * k)
    gl.setPixelRatio(vista.dpr)
    gl.setSize(vista.w, vista.h, false)
  }
  const sinSombras = () => {
    sol.castShadow = false
    gl.shadowMap.enabled = false
  }
  const medirRitmo = vigilar({
    limite: modesto ? 0.045 : 0.027,
    rebajas: ligero ? [nitidez(0.8), nitidez(0.7)] : [nitidez(0.8), sinSombras, nitidez(0.8), nitidez(0.7)],
    rendirse() {
      quieto = true
      viaje.t = viaje.etapa = -1
      escamas.visible = pellets.visible = false
      for (const { residuo, producto } of MATERIALES) {
        producto.visible = false
        residuo.g.scale.setScalar(residuo.escala)
      }
      avisar({ etapa: -1, material: 0 })
    },
  })

  function paso(ahora) {
    raf = 0
    // En equipos modestos basta con 30 cuadros por segundo
    if (modesto && antes && ahora - antes < 28) return pedir()
    const real = antes ? (ahora - antes) / 1000 : 0.016
    const dt = Math.min(0.1, real)
    antes = ahora
    // Antes de dibujar: cambiar el tamaño borra el lienzo
    if (!quieto && activo) medirRitmo(real)
    const sigue = !quieto
    if (sigue) t += dt
    const k = quieto ? 1 : 1 - Math.exp(-dt * 7)
    // Lo que la persona señala manda; si no señala nada, se enciende la etapa del viaje
    if (viaje.t >= 0) viaje.t += quieto ? 0 : dt
    // Mientras alguien mira un actor, el siguiente viaje espera
    else if (elegido < 0 && !quieto && (viaje.espera -= dt) <= 0) viaje.t = 0
    const foco = elegido >= 0 ? elegido : viaje.etapa >= 0 ? VIAJE[viaje.etapa][1] : -1
    actores.forEach((a, i) => {
      a.sel += (Number(i === foco) - a.sel) * k
      a.pulso += dt
    })
    mira.x += (mira.mx - mira.x) * (quieto ? 1 : 1 - Math.exp(-dt * 2.6))
    mira.y += (mira.my - mira.y) * (quieto ? 1 : 1 - Math.exp(-dt * 2.6))
    dibujar()
    alListo?.()
    alListo = null
    if (sigue && activo) pedir()
  }
  const pedir = () => (raf ||= requestAnimationFrame(paso))

  return {
    // Compila sin trabar la página
    async preparar() {
      camara.position.z = DIST
      mover()
      await gl.compileAsync(escena, camara)
    },
    medir({ w, h, cx, cy, px, dpr, sinAnimar = false }) {
      vista = { w, h, cx, cy, px, dpr: Math.min(dpr, vista?.w === w && vista?.h === h ? vista.dpr : dpr) }
      quieto = sinAnimar
      gl.setPixelRatio(vista.dpr)
      gl.setSize(w, h, false)
      return new Promise((si) => {
        alListo = si
        if (activo) dibujar()
        pedir()
      })
    },
    elegir(i) {
      if (i >= 0 && i !== elegido) actores[i].pulso = 0
      elegido = i
      if (vista) pedir()
    },
    // Arranca los viajes; al volver a la portada siguen donde iban
    viajar() {
      if (viaje.t < 0 && viaje.espera === Infinity) viaje.t = 0
      else avisar({ etapa: viaje.etapa, material: viaje.cual })
    },
    mirar({ x, y }) {
      mira.mx = x
      mira.my = y
    },
    pausar() {
      activo = false
      cancelAnimationFrame(raf)
      raf = 0
    },
    seguir() {
      activo = true
      antes = 0
      if (vista) pedir()
    },
    // Para la foto fija: una sola capa, en el primer instante
    foto(vistaFoto, capa) {
      vista = vistaFoto
      gl.setPixelRatio(vista.dpr)
      gl.setSize(vista.w, vista.h, false)
      capaPlaneta.visible = capa !== 'actores'
      capaActores.visible = capa !== 'planeta'
      actores.forEach((a, i) => (a.sel = Number(i === vistaFoto.sel)))
      t = vistaFoto.t ?? 0
      viaje.t = vistaFoto.viaje ?? -1
      alistar(vistaFoto.material ?? 0)
      if (viaje.t >= 0) {
        viaje.etapa = VIAJE.findLastIndex(([desde]) => viaje.t >= desde)
        if (viaje.etapa >= 0) actores[VIAJE[viaje.etapa][1]].sel = 1
      }
      dibujar()
    },
    info: () => gl.info.render,
  }
}
