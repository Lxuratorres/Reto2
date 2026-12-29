import * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js'
import { ACTORES, ALTO, ANGULOS, DIST, enVuelta, ESCALA, PLANETA } from './composicion'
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

export async function crearEstudio(canvas, { ligero = false } = {}) {
  const gl = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' })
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

  const [glb, mapa] = await Promise.all([
    new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync('/portada3d/ecosistema.glb'),
    new THREE.ImageBitmapLoader().setOptions({ imageOrientation: 'flipY', colorSpaceConversion: 'none' }).loadAsync('/portada3d/tierra.webp'),
  ])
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
  sol.position.set(-4.5, 7, 10)
  sol.castShadow = !ligero
  sol.shadow.mapSize.setScalar(2048)
  sol.shadow.normalBias = 0.018
  sol.shadow.bias = -0.0004
  sol.shadow.radius = 4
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
    const cuerpo = new THREE.Group()
    cuerpo.scale.setScalar(ESCALA)
    const luz = new THREE.MeshBasicMaterial({ color: '#b6f56a', toneMapped: false })
    const anillo = new THREE.Mesh(new THREE.TorusGeometry(0.972, 0.014, 10, 120).rotateX(Math.PI / 2), luz)
    anillo.position.y = -0.152
    const resplandor = new THREE.Mesh(plano, mancha('#c9ff7d', 0.4, 1.2))
    resplandor.position.y = -0.2
    resplandor.scale.setScalar(2.9)
    resplandor.renderOrder = -4
    cuerpo.add(viste(nombre, maqueta({ vertexColors: true }, brillo)), anillo, resplandor)
    g.add(cuerpo)
    capaActores.add(g)
    const sombra = suelo(capaActores, ACTORES[i][0], ACTORES[i][1] - 1.02, ACTORES[i][2], 2.7, 2.1, i ? 0.32 : 0)
    return { g, cuerpo, brillo, luz, resplandor, sombra, sel: 0 }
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
    sueltos.push({ g, p, giro, fase: sueltos.length * 1.7 })
    return g
  }
  const pet = transparente('#c4e6f5')
  const tapa = new THREE.MeshPhysicalMaterial({ color: '#1766c4', roughness: 0.32, clearcoat: 0.4 })
  const blanco = new THREE.MeshPhysicalMaterial({ color: '#fbfcf8', roughness: 0.34, clearcoat: 0.45, clearcoatRoughness: 0.2 })
  const botella = [viste('pet-cuerpo', pet), viste('pet-tapa', tapa)]
  botella[0].receiveShadow = false
  botella[0].renderOrder = 4
  suelta(capaPlaneta, botella, [-1.98, 0.82, 0.1], [0.1, 0.3, 0.3], 0.7, 1.2)
  suelta(capaPlaneta, ['pead-cuerpo', 'pead-tapa', 'pead-tapa-aro'].map((n) => viste(n, blanco)), [2.05, 0.72, 0.1], [0.08, -0.45, -0.2], 0.56, 1.3)
  suelta(capaPlaneta, [viste('carton', maqueta({ vertexColors: true }))], [-2.82, 0.42, 0.1], [0.42, 0.55, 0.2], 0.72)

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
  // Tramo 1: residuos separados. Tramo 2: escamas. Tramo 3: envases nuevos
  const perfilFrasco = [[0.001, 0], [0.19, 0], [0.22, 0.03], [0.22, 0.5], [0.2, 0.6], [0.09, 0.7], [0.09, 0.8], [0.11, 0.8], [0.11, 0.92], [0.001, 0.92]].map(([x, y]) => new THREE.Vector2(x, y - 0.46))
  const frasco = new THREE.LatheGeometry(perfilFrasco, 24)
  const tramos = [
    [frasco, transparente('#9fd8ee', 0.4), ['#ffffff'], 6, 0.27],
    [escama, facetas, AZULES, 26, 0.05],
    [frasco, new THREE.MeshPhysicalMaterial({ roughness: 0.3, clearcoat: 0.5 }), ['#2f9440', '#f3c02f', '#f7f8f4'], 6, 0.25],
  ].map(([geo, mat, cs, n, s], k) => ({ m: enjambre(geo, mat, cs, n), n, s, k, d: Array.from({ length: n }, () => [r(), (r() - 0.5) * 2, r() * 6]) }))
  tramos[0].m.renderOrder = 4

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
    actores.forEach((a, i) => {
      const b = Math.sin(t * 0.7 + i * 2.1)
      a.g.position.y = ACTORES[i][1] + b * 0.035 + a.sel * 0.05
      a.cuerpo.scale.setScalar(ESCALA * (1 + a.sel * 0.075))
      a.brillo.value = a.sel * 0.2
      const pulso = 0.5 + 0.5 * Math.sin(t * 1.8 - i * 2.1)
      a.luz.color.setRGB(0.42 + 0.3 * pulso + a.sel * 0.4, 0.86 + 0.2 * pulso + a.sel * 0.3, 0.14 + 0.16 * pulso + a.sel * 0.4)
      a.resplandor.material.uniforms.uF.value = 0.16 + pulso * 0.12 + a.sel * 0.62
      a.sombra.scale.x = 2.7 - b * 0.08
      uSel.value.setComponent(i, a.sel)
    })
    for (const h of hilos) h.userData.u.uSel.value.x = actores[h.userData.i].sel
    for (const { g, p, giro, fase } of sueltos) {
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
    for (const { m, n, s, k, d } of tramos) {
      const [a, b] = [CORTES[k], CORTES[k + 1] ?? 1]
      d.forEach(([al, lado, giro], i) => {
        const u = (i / n + al * (0.6 / n) + t * 0.035) % 1
        O.position.set(...enVuelta(90 + (a + (b - a) * u) * 360, 1 + lado * (k === 1 ? 0.045 : 0.02)))
        O.position.y += lado * (k === 1 ? 0.07 : 0.05) + 0.05
        O.rotation.set(giro + t * 0.5, giro * 2 + t * 0.35, giro)
        // Nace en un actor y se entrega en el siguiente
        O.scale.setScalar(s * (k === 1 ? 0.6 + al * 0.9 : 1) * Math.max(0.001, suave(u, 0.12, 0.24) * (1 - suave(u, 0.76, 0.88))))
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
  }

  /* ---------- Cámara y bucle ---------- */
  let vista = null
  let raf = 0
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
    gl.render(escena, camara)
  }

  // Si el equipo no alcanza, baja la nitidez; si ni así puede, deja la escena quieta
  const ritmo = { suma: 0, n: 0 }
  function medirRitmo(dt) {
    if (dt > 0.4) return
    ritmo.suma += dt
    if (++ritmo.n < 45) return
    const media = ritmo.suma / ritmo.n
    ritmo.suma = ritmo.n = 0
    if (media < 0.027) return
    if (vista.dpr > 0.8) {
      vista.dpr = Math.max(0.75, vista.dpr * 0.8)
      gl.setPixelRatio(vista.dpr)
      gl.setSize(vista.w, vista.h, false)
    } else if (gl.shadowMap.enabled) {
      sol.castShadow = false
      gl.shadowMap.enabled = false
    } else if (media > 0.07) quieto = true
  }

  function paso(ahora) {
    raf = 0
    const real = antes ? (ahora - antes) / 1000 : 0.016
    const dt = Math.min(0.05, real)
    antes = ahora
    // Antes de dibujar: cambiar el tamaño borra el lienzo
    if (!quieto && activo) medirRitmo(real)
    const sigue = !quieto
    if (sigue) t += dt
    const k = quieto ? 1 : 1 - Math.exp(-dt * 7)
    actores.forEach((a, i) => (a.sel += (Number(i === elegido) - a.sel) * k))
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
      elegido = i
      if (vista) pedir()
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
      dibujar()
    },
    info: () => gl.info.render,
  }
}
