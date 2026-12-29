import * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js'
import { FullScreenQuad } from 'three/examples/jsm/postprocessing/Pass.js'
import { crearEntorno, crearMateriales } from './materiales'
import { ARREGLOS, FONDO, ORDEN } from './composicion'

const DIST = 15
const ALTO = 0.13
const g = Math.PI / 180

// Sucesión que reparte bien las muestras de luz y de borde
const reparto = (i, k) => (0.5 + (i + 1) * [0.7548776662, 0.5698402910, 0.8191725134, 0.6710436067, 0.5497004779, 0.8566748838][k]) % 1

const finalFrag = /* glsl */ `
uniform sampler2D uSuma, uMascara;
uniform float uN;
uniform vec4 uSel;
uniform float uHay;
uniform vec3 uFondo;
varying vec2 vUv;
vec3 neutral(vec3 c) {
  float x = min(c.r, min(c.g, c.b));
  c -= x < .08 ? x - 6.25 * x * x : .04;
  float p = max(c.r, max(c.g, c.b));
  if (p < .76) return c;
  float n = 1. - .0576 / (p + .24 - .76);
  c *= n / p;
  return mix(c, vec3(n), 1. - 1. / (.15 * (p - n) + 1.));
}
void main() {
  vec3 c = texture2D(uSuma, vUv).rgb / uN;
  vec4 m = texture2D(uMascara, vUv);
  // Lo que no está elegido se aleja hacia el fondo
  float otros = dot(m, 1. - uSel) * uHay;
  c = mix(c, uFondo, otros * .4) * (1. + dot(m, uSel) * .05);
  c = neutral(c);
  c = mix(c * 12.92, 1.055 * pow(max(c, 0.), vec3(1. / 2.4)) - .055, step(.0031308, c));
  c += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - .5) / 255.;
  gl_FragColor = vec4(c, 1.);
}`
const quadVert = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }'

export async function crearEstudio(canvas) {
  const gl = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: 'high-performance' })
  gl.debug.checkShaderErrors = import.meta.env.DEV
  gl.toneMapping = THREE.NoToneMapping
  gl.shadowMap.enabled = true
  gl.shadowMap.type = THREE.PCFShadowMap
  gl.autoClear = true

  const escena = new THREE.Scene()
  const camara = new THREE.PerspectiveCamera(10, 1, 4, 40)
  const entorno = crearEntorno(gl)
  escena.environment = entorno.texture

  // El fondo se corrige para que, revelado, sea exactamente el color de la página
  const fondo = new THREE.Color(FONDO)
  fondo.setRGB(fondo.r + 0.04, fondo.g + 0.04, fondo.b + 0.04)
  escena.background = fondo

  const materiales = crearMateriales()
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
  const { scene: raiz } = await loader.loadAsync('/portada3d/objetos.glb')
  const piezas = {}
  raiz.traverse((o) => {
    if (!o.isMesh) return
    const clave = Object.keys(materiales).find((k) => o.name.startsWith(k))
    o.material.dispose()
    o.material = materiales[clave]
    o.castShadow = o.receiveShadow = true
    piezas[o.name] = o
  })

  const suelo = new THREE.Mesh(new THREE.PlaneGeometry(60, 30), new THREE.ShadowMaterial({ color: '#16301a', opacity: 0.42 }))
  suelo.rotation.x = -Math.PI / 2
  suelo.receiveShadow = true
  escena.add(suelo)

  const luces = [2.2, 2.7].map((fuerza) => {
    const l = new THREE.DirectionalLight('#ffffff', fuerza)
    l.castShadow = true
    l.shadow.mapSize.setScalar(1280)
    l.shadow.bias = -0.0006
    l.shadow.normalBias = 0.012
    l.shadow.radius = 5
    Object.assign(l.shadow.camera, { near: 1, far: 26 })
    escena.add(l, l.target)
    return l
  })
  // La película de la bolsa deja pasar parte de la luz: su sombra es más clara
  const grupos = ORDEN.map(() => new THREE.Group())
  escena.add(...grupos)

  function acomodar(arreglo) {
    const { objetos, medio, suelo: y } = ARREGLOS[arreglo]
    ORDEN.forEach((id, i) => {
      const o = objetos[id]
      const grupo = grupos[i]
      grupo.clear()
      grupo.position.set(...o.pos)
      grupo.rotation.set(...o.giro.map((a) => a * g))
      grupo.scale.setScalar(o.escala)
      const centro = new THREE.Group()
      centro.position.set(...o.centro.map((v) => -v))
      grupo.add(centro)
      for (const [nombre, pos, giro] of o.piezas) {
        // Las piezas del GLB traen su propia escala comprimida: se envuelven
        const caja = new THREE.Group()
        caja.position.set(...pos)
        caja.rotation.set(...giro.map((a) => a * g))
        caja.add(piezas[nombre])
        centro.add(caja)
      }
    })
    suelo.position.y = y
    for (const l of luces) {
      const c = l.shadow.camera
      const r = Math.max(...medio) + 0.9
      Object.assign(c, { left: -r, right: r, top: r, bottom: -r })
      c.updateProjectionMatrix()
    }
    escena.updateMatrixWorld(true)
  }

  /* ---------- Máscara: qué píxel es de qué objeto ---------- */
  const tintas = ORDEN.map((_, i) => new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    vertexShader: 'varying float vC; void main() { vC = uv.y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `varying float vC; void main() { ${i === 3 ? 'if (vC < .5) discard;' : ''} gl_FragColor = vec4(${[0, 1, 2, 3].map((k) => (k === i ? '1.' : '0.')).join()}); }`,
  }))
  const lienzo = (tipo, extra) => new THREE.WebGLRenderTarget(4, 4, { type: tipo, ...extra })
  const toma = lienzo(THREE.HalfFloatType)
  const suma = lienzo(THREE.HalfFloatType, { depthBuffer: false })
  const mascara = lienzo(THREE.UnsignedByteType, { samples: 4 })

  function enmascarar() {
    const antes = []
    grupos.forEach((x, i) => x.traverse((o) => {
      if (!o.isMesh) return
      antes.push([o, o.material])
      o.material = tintas[i]
    }))
    suelo.visible = false
    escena.background = null
    gl.setClearColor(0, 0)
    gl.setRenderTarget(mascara)
    gl.shadowMap.autoUpdate = false
    gl.render(escena, camara)
    gl.shadowMap.autoUpdate = true
    escena.background = fondo
    suelo.visible = true
    for (const [o, m] of antes) o.material = m
  }

  const copia = new FullScreenQuad(new THREE.ShaderMaterial({
    uniforms: { t: { value: toma.texture } },
    vertexShader: quadVert,
    // Un brillo suelto no puede dominar el promedio
    fragmentShader: 'uniform sampler2D t; varying vec2 vUv; void main() { gl_FragColor = vec4(min(texture2D(t, vUv).rgb, 6.), 1.); }',
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, depthTest: false, depthWrite: false,
  }))
  const sel = new THREE.Vector4()
  const revelado = new FullScreenQuad(new THREE.ShaderMaterial({
    uniforms: {
      uSuma: { value: suma.texture }, uMascara: { value: mascara.texture }, uN: { value: 1 }, uSel: { value: sel }, uHay: { value: 0 }, uFondo: { value: fondo },
    },
    vertexShader: quadVert, fragmentShader: finalFrag, depthTest: false, depthWrite: false,
  }))

  let vista = null
  let n = 0
  let total = 48
  let raf = 0
  let elegido = -1
  let alListo = null
  let quieto = false
  const metas = [0, 0, 0, 0]

  function encuadrar(dx = 0, dy = 0) {
    const { w, h, cx, cy, px } = vista
    camara.fov = (2 * Math.atan(h / 2 / px / DIST)) / g
    camara.aspect = w / h
    camara.position.set(0, Math.sin(ALTO) * DIST, Math.cos(ALTO) * DIST)
    camara.lookAt(0, 0, 0)
    camara.setViewOffset(w, h, w / 2 - cx + dx, h / 2 - cy + dy, w, h)
  }

  const dir = new THREE.Vector3()
  function iluminar(i) {
    // Luz principal: una caja grande arriba a la izquierda
    dir.set(-0.62 + (reparto(i, 0) - 0.5) * 0.75, 1, 0.62 + (reparto(i, 1) - 0.5) * 0.75).normalize()
    luces[0].position.copy(dir).multiplyScalar(12)
    // Relleno: llega desde toda la bóveda y dibuja la sombra de contacto
    const y = 0.24 + reparto(i, 2) * 0.76
    const a = reparto(i, 3) * Math.PI * 2
    const r = Math.sqrt(1 - y * y)
    luces[1].position.set(Math.cos(a) * r, y, Math.sin(a) * r).multiplyScalar(12)
  }

  function revelar() {
    revelado.material.uniforms.uN.value = Math.max(1, n)
    gl.setRenderTarget(null)
    revelado.render(gl)
  }

  function tomar() {
    encuadrar(reparto(n, 4) - 0.5, reparto(n, 5) - 0.5)
    iluminar(n)
    gl.setRenderTarget(toma)
    gl.render(escena, camara)
    gl.setRenderTarget(suma)
    gl.autoClear = false
    copia.render(gl)
    gl.autoClear = true
    n++
  }

  function paso() {
    raf = 0
    let sigue = false
    if (n < total) {
      if (!n) {
        gl.setRenderTarget(suma)
        gl.setClearColor(0, 0)
        gl.clear()
        encuadrar()
        enmascarar()
      }
      tomar()
      sigue = true
      if (n === total) {
        alListo?.()
        alListo = null
      }
    }
    const u = revelado.material.uniforms
    const hay = elegido >= 0 ? 1 : 0
    const mueve = (a, b) => (quieto || Math.abs(b - a) < 0.004 ? b : a + (b - a) * 0.16)
    u.uHay.value = mueve(u.uHay.value, hay)
    metas.forEach((_, i) => {
      const v = sel.getComponent(i)
      // Al soltar, el objeto conserva su realce mientras vuelven los demás
      const b = hay ? Number(i === elegido) : v
      sel.setComponent(i, mueve(v, b))
      if (sel.getComponent(i) !== b) sigue = true
    })
    if (u.uHay.value !== hay) sigue = true
    if (n === total) revelar()
    if (sigue) pedir()
  }
  const pedir = () => (raf ||= requestAnimationFrame(paso))

  let arregloActual = null
  return {
    // Compila sin trabar la página
    async preparar() {
      acomodar('ancha')
      arregloActual = 'ancha'
      const c = new THREE.PerspectiveCamera(20, 1, 1, 40)
      c.position.z = DIST
      gl.setRenderTarget(toma)
      const p = gl.compileAsync(escena, c)
      gl.setRenderTarget(null)
      await p
    },
    medir({ w, h, cx, cy, px, dpr, arreglo, muestras = 48 }) {
      if (arreglo !== arregloActual) acomodar(arreglo)
      arregloActual = arreglo
      vista = { w, h, cx, cy, px }
      gl.setPixelRatio(dpr)
      gl.setSize(w, h, false)
      const [W, H] = [gl.domElement.width, gl.domElement.height]
      for (const t of [toma, suma, mascara]) t.setSize(W, H)
      total = muestras
      n = 0
      return new Promise((r) => {
        alListo = r
        pedir()
      })
    },
    elegir(i, sinAnimar) {
      elegido = i
      quieto = sinAnimar
      if (n === total) pedir()
    },
    pausar() {
      cancelAnimationFrame(raf)
      raf = 0
    },
    seguir: () => vista && pedir(),
    info: () => gl.info.render,
  }
}
