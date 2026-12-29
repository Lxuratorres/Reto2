import * as THREE from 'three'
import { ligero, modesto } from '../../utils/equipo'
import { exigirTarjeta, vigilar } from '../../utils/ritmo'

const RAD = Math.PI / 180
const FOV = 30
const TAU = Math.PI * 2

// Punto de la esfera a partir de longitud y latitud (coincide con las texturas)
export function punto(lon, lat, r = 1) {
  const a = lon * RAD
  const b = lat * RAD
  return new THREE.Vector3(r * Math.cos(b) * Math.cos(a), r * Math.sin(b), -r * Math.cos(b) * Math.sin(a))
}

// Los contornos vienen como diferencias de 1/20 de grado
function abrir(mundo) {
  return mundo.map(([id, polis]) => ({
    id,
    polis: polis.map((anillos) =>
      anillos.map((d) => {
        const r = new Float32Array(d.length)
        let x = 0
        let y = 0
        for (let i = 0; i < d.length; i += 2) {
          x += d[i]
          y += d[i + 1]
          r[i] = x / 20
          r[i + 1] = y / 20
        }
        return r
      }),
    ),
  }))
}

function dentro(anillo, lon, lat) {
  let si = false
  for (let i = 0, j = anillo.length - 2; i < anillo.length; j = i, i += 2) {
    const yi = anillo[i + 1]
    const yj = anillo[j + 1]
    if (yi > lat !== yj > lat && lon < ((anillo[j] - anillo[i]) * (lat - yi)) / (yj - yi) + anillo[i]) si = !si
  }
  return si
}

const vsMundo = /* glsl */ `
  varying vec2 vUv; varying vec3 vN; varying vec3 vP;
  void main() {
    vUv = uv;
    vN = normalize(normalMatrix * normal);
    vec4 p = modelViewMatrix * vec4(position, 1.);
    vP = p.xyz;
    gl_Position = projectionMatrix * p;
  }`

const fsMundo = /* glsl */ `
  uniform sampler2D uTierra, uDatos, uSel;
  uniform float uVer, uSelF, uListo;
  varying vec2 vUv; varying vec3 vN; varying vec3 vP;
  float malla(float v, float n) {
    float f = abs(fract(v * n - .5) - .5) / max(fwidth(v * n), 1e-5);
    return 1. - min(f, 1.);
  }
  void main() {
    vec3 n = normalize(vN), v = normalize(-vP);
    float l = texture2D(uTierra, vUv).r;
    float tierra = smoothstep(.13, .34, l);
    vec3 mar = mix(vec3(.27, .47, .36), vec3(.52, .72, .58), smoothstep(.02, .2, l));
    vec3 suelo = mix(vec3(.72, .84, .67), vec3(1., .975, .91), smoothstep(.2, .75, l));
    vec3 c = mix(mar, suelo, tierra);
    vec3 sol = normalize(vec3(-.45, .55, .75));
    float luz = max(dot(n, sol), 0.);
    float g = max(malla(vUv.x, 24.), malla(vUv.y, 12.));
    c = mix(c, vec3(1.), g * .16);
    vec4 d = texture2D(uDatos, vUv);
    c = mix(c, d.rgb, d.a * uVer);
    vec4 s = texture2D(uSel, vUv);
    c = mix(c, s.rgb, s.a * uSelF);
    c *= .7 + .4 * luz;
    c += vec3(.5, .55, .4) * pow(max(dot(reflect(-sol, n), v), 0.), 26.) * (1. - tierra) * .5;
    float borde = pow(1. - max(dot(n, v), 0.), 3.);
    c = mix(c, vec3(.88, .95, .82), borde * .7);
    gl_FragColor = vec4(c * uListo, uListo);
  }`

const vsMarca = /* glsl */ `
  attribute vec3 aColor; attribute vec3 aDato; // tamaño, fase, nivel
  uniform float uZoom;
  varying vec2 vUv; varying vec3 vC; varying vec3 vD;
  void main() {
    vUv = uv * 2. - 1.; vC = aColor; vD = aDato;
    gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position * aDato.x * uZoom, 1.);
  }`

const fsMarca = /* glsl */ `
  uniform float uT, uVer;
  varying vec2 vUv; varying vec3 vC; varying vec3 vD;
  void main() {
    float r = length(vUv);
    float nucleo = smoothstep(.2, .16, r);
    float aro = smoothstep(.28, .24, r);
    float halo = pow(max(1. - r, 0.), 1.7) * .62;
    float k = fract(uT * .38 + vD.y);
    float onda = smoothstep(.05, 0., abs(r - mix(.26, .94, k))) * (1. - k) * step(1.5, vD.z);
    vec3 c = mix(vC, vec3(1.), aro - nucleo);
    gl_FragColor = vec4(c, max(max(aro, halo), onda * .9) * uVer);
  }`

const vsHaz = /* glsl */ `
  attribute vec3 aColor; attribute float aAlto;
  uniform float uSube;
  varying float vH; varying vec3 vC;
  void main() {
    vH = uv.y; vC = aColor;
    vec3 p = position; p.z *= max(aAlto * uSube, .0001);
    gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(p, 1.);
  }`

const fsHaz = /* glsl */ `
  uniform float uVer; varying float vH; varying vec3 vC;
  void main() { gl_FragColor = vec4(vC * .92, pow(1. - vH, .7) * uVer); }`

const vsArco = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`
const fsArco = /* glsl */ `
  uniform float uT, uFase, uVer; varying vec2 vUv;
  void main() {
    float cola = fract(vUv.x - uT * .16 - uFase);
    float a = .3 + pow(cola, 9.) * .7;
    a *= smoothstep(0., .06, vUv.x) * smoothstep(1., .94, vUv.x);
    gl_FragColor = vec4(.14, .27, .12, a * uVer);
  }`

const fsAire = /* glsl */ `
  varying vec3 vN; varying vec3 vP;
  void main() {
    float f = pow(max(dot(normalize(vN), normalize(vP)), 0.), 3.4);
    float luz = .45 + .55 * max(dot(-normalize(vN), normalize(vec3(-.45, .55, .4))), 0.);
    gl_FragColor = vec4(.48, .69, .42, min(f * luz * 1.5, .8));
  }`

const suave = { transparent: true, depthWrite: false }

export function crearGlobo({ canvas, marco, etiqueta, paises, mundo, texturas, quieto, onElegir, onPasar, onListo, onLento }) {
  const formas = abrir(mundo)
  const porId = new Map(paises.map((p) => [p.id, p]))
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance', failIfMajorPerformanceCaveat: true })
  exigirTarjeta(renderer)
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, modesto ? 1.1 : ligero ? 1.5 : 1.75))
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace
  const escena = new THREE.Scene()
  const camara = new THREE.PerspectiveCamera(FOV, 1, 0.1, 60)
  const globo = new THREE.Group()
  escena.add(globo)

  /* ---------- Texturas de datos ---------- */
  const lienzo = (ancho) => {
    const c = document.createElement('canvas')
    c.width = ancho
    c.height = ancho / 2
    const t = new THREE.CanvasTexture(c)
    t.colorSpace = THREE.NoColorSpace
    t.wrapS = THREE.RepeatWrapping
    t.anisotropy = 4
    return { c, t, g: c.getContext('2d') }
  }
  const datos = lienzo(ligero ? 2048 : 4096)
  const marca = lienzo(ligero ? 1024 : 2048)

  const trazar = (g, forma, k) => {
    g.beginPath()
    for (const anillos of forma.polis)
      for (const r of anillos) {
        for (let i = 0; i < r.length; i += 2) {
          const x = (r[i] + 180) * k
          const y = (90 - r[i + 1]) * k
          if (i) g.lineTo(x, y)
          else g.moveTo(x, y)
        }
        g.closePath()
      }
  }

  const tierra = new THREE.TextureLoader().load(texturas, () => {
    listo = true
  })
  tierra.colorSpace = THREE.NoColorSpace
  tierra.wrapS = THREE.RepeatWrapping
  tierra.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy())
  let listo = false

  const matMundo = new THREE.ShaderMaterial({
    vertexShader: vsMundo,
    fragmentShader: fsMundo,
    uniforms: {
      uTierra: { value: tierra },
      uDatos: { value: datos.t },
      uSel: { value: marca.t },
      uVer: { value: 0 },
      uSelF: { value: 0 },
      uListo: { value: 0 },
    },
  })
  globo.add(new THREE.Mesh(new THREE.SphereGeometry(1, ligero ? 80 : 128, ligero ? 50 : 80), matMundo))

  const aire = new THREE.Mesh(
    new THREE.SphereGeometry(1.17, 64, 48),
    new THREE.ShaderMaterial({ vertexShader: vsMundo, fragmentShader: fsAire, side: THREE.BackSide, ...suave }),
  )
  escena.add(aire)

  /* ---------- Anillo ---------- */
  const pos = []
  for (let i = 0; i < 180; i++) {
    const a = (i / 180) * TAU
    const r2 = i % 15 === 0 ? 1.335 : 1.312
    pos.push(Math.cos(a) * 1.3, Math.sin(a) * 1.3, 0, Math.cos(a) * r2, Math.sin(a) * r2, 0)
  }
  const gAn = new THREE.BufferGeometry()
  gAn.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  const anillo = new THREE.LineSegments(gAn, new THREE.LineBasicMaterial({ color: 0x528844, opacity: 0.5, ...suave }))
  escena.add(anillo)

  /* ---------- Marcas, haces y arcos ---------- */
  const capa = new THREE.Group()
  globo.add(capa)
  const uT = { value: 0 }
  const uVer = { value: 0 }
  const uSube = { value: 0 }
  const uZoom = { value: 1 }
  let activos = []
  const limpiar = (g) => {
    g.traverse((o) => {
      o.geometry?.dispose()
      o.material?.dispose()
    })
    g.clear()
  }

  function pintarDatos(items) {
    const { c, g, t } = datos
    const k = c.width / 360
    const col = new Map(items.map((i) => [i.id, i]))
    g.clearRect(0, 0, c.width, c.height)
    for (const f of formas) {
      trazar(g, f, k)
      const item = col.get(f.id)
      if (item) {
        g.globalAlpha = item.nivel ? 0.52 : 0.3
        g.fillStyle = item.color
        g.fill('evenodd')
      }
      g.globalAlpha = 0.6
      g.strokeStyle = '#48683c'
      g.lineWidth = c.width / 3400
      g.stroke()
    }
    g.globalAlpha = 1
    t.needsUpdate = true
  }

  function armar(items) {
    limpiar(capa)
    pintarDatos(items)
    activos = items.map((i) => ({ ...i, v: punto(...porId.get(i.id).p) }))
    const n = activos.length
    const z = new THREE.Vector3(0, 0, 1)
    const m = new THREE.Matrix4()
    const q = new THREE.Quaternion()
    const uno = new THREE.Vector3(1, 1, 1)
    const color = new THREE.Color()

    const gMarca = new THREE.PlaneGeometry(1, 1)
    const gHaz = new THREE.CylinderGeometry(0.0032, 0.005, 1, 6, 1, true)
    gHaz.rotateX(Math.PI / 2)
    gHaz.translate(0, 0, 0.5)
    const cs = new Float32Array(n * 3)
    const ds = new Float32Array(n * 3)
    const hs = new Float32Array(n)
    const matM = new THREE.ShaderMaterial({ vertexShader: vsMarca, fragmentShader: fsMarca, uniforms: { uT, uVer, uZoom }, ...suave })
    const matH = new THREE.ShaderMaterial({ vertexShader: vsHaz, fragmentShader: fsHaz, uniforms: { uVer, uSube }, side: THREE.DoubleSide, ...suave })
    const marcas = new THREE.InstancedMesh(gMarca, matM, n)
    const haces = new THREE.InstancedMesh(gHaz, matH, n)
    activos.forEach((a, i) => {
      q.setFromUnitVectors(z, a.v)
      marcas.setMatrixAt(i, m.compose(a.v.clone().multiplyScalar(1.004), q, uno))
      haces.setMatrixAt(i, m.compose(a.v, q, uno))
      color.set(a.color).convertLinearToSRGB()
      cs.set([color.r, color.g, color.b], i * 3)
      ds.set([0.034 + a.nivel * 0.026 + a.peso * 0.06, (i * 0.618) % 1, a.nivel], i * 3)
      hs[i] = a.nivel ? 0.03 + a.peso * 0.34 : 0
    })
    gMarca.setAttribute('aColor', new THREE.InstancedBufferAttribute(cs, 3))
    gMarca.setAttribute('aDato', new THREE.InstancedBufferAttribute(ds, 3))
    gHaz.setAttribute('aColor', new THREE.InstancedBufferAttribute(cs, 3))
    gHaz.setAttribute('aAlto', new THREE.InstancedBufferAttribute(hs, 1))
    marcas.frustumCulled = haces.frustumCulled = false
    capa.add(haces, marcas)

    // Unen los países con los valores más altos; no representan flujos
    const top = [...activos].sort((a, b) => b.valor - a.valor).slice(0, 8)
    top.slice(1).forEach((b, i) => {
      const a = top[i].v
      const ang = a.angleTo(b.v)
      const pts = []
      for (let s = 0; s <= 40; s++) {
        const u = s / 40
        const p = a.clone().multiplyScalar(Math.sin((1 - u) * ang)).addScaledVector(b.v, Math.sin(u * ang)).normalize()
        pts.push(p.multiplyScalar(1.004 + Math.sin(u * Math.PI) * Math.min(0.42, ang * 0.24)))
      }
      const tubo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 48, 0.0022, 5)
      capa.add(new THREE.Mesh(tubo, new THREE.ShaderMaterial({ vertexShader: vsArco, fragmentShader: fsArco, uniforms: { uT, uVer, uFase: { value: i * 0.37 } }, ...suave })))
    })
  }

  /* ---------- Vista ---------- */
  const vista = { lon: 100, lat: 14, zoom: 1 }
  const meta = { lon: 100, lat: 14, zoom: 1 }
  const vel = { lon: 0, lat: 0 }
  let ancho = 1
  let alto = 1
  let base = 200
  let elegido = null
  let pasando = null
  let espera = 0
  let arrastra = false
  let pendiente = null
  let vivo = true
  let raf = 0
  let antes = performance.now()

  function medir() {
    const c = canvas.parentElement.getBoundingClientRect()
    const s = marco.getBoundingClientRect()
    ancho = Math.max(1, canvas.parentElement.clientWidth)
    alto = Math.max(1, canvas.parentElement.clientHeight)
    renderer.setSize(ancho, alto, false)
    camara.aspect = ancho / alto
    base = Math.min(s.width / 2 / 1.14, s.height / 2 / 1.16)
    const dx = c.left + c.width / 2 - (s.left + s.width / 2)
    const dy = c.top + c.height / 2 - (s.top + s.height / 2)
    camara.setViewOffset(ancho, alto, dx, dy, ancho, alto)
  }
  const ro = new ResizeObserver(medir)
  ro.observe(canvas.parentElement)
  ro.observe(marco)
  medir()

  const rayo = new THREE.Raycaster()
  const bola = new THREE.Sphere(new THREE.Vector3(), 1)
  const tmp = new THREE.Vector3()
  function paisEn(e) {
    const c = canvas.getBoundingClientRect()
    const x = e.clientX - c.left
    const y = e.clientY - c.top
    // Primero las marcas: así se pueden elegir también los países pequeños
    let mejor = null
    let cerca = e.pointerType === 'touch' ? 20 : 11
    for (const a of activos) {
      tmp.copy(a.v).applyMatrix4(globo.matrixWorld)
      if (tmp.z < 0.18) continue
      tmp.project(camara)
      const d = Math.hypot(((tmp.x + 1) / 2) * ancho - x, ((1 - tmp.y) / 2) * alto - y)
      if (d < cerca) {
        cerca = d
        mejor = a.id
      }
    }
    if (mejor) return mejor
    rayo.setFromCamera(new THREE.Vector2((x / ancho) * 2 - 1, 1 - (y / alto) * 2), camara)
    if (!rayo.ray.intersectSphere(bola, tmp)) return null
    globo.worldToLocal(tmp)
    const lat = Math.asin(THREE.MathUtils.clamp(tmp.y, -1, 1)) / RAD
    const lon = Math.atan2(-tmp.z, tmp.x) / RAD
    for (const f of formas)
      for (const [fuera, ...huecos] of f.polis)
        if (dentro(fuera, lon, lat) && !huecos.some((h) => dentro(h, lon, lat))) return porId.has(f.id) ? f.id : null
    return null
  }

  const fijarZoom = (z) => {
    meta.zoom = THREE.MathUtils.clamp(z, 1, 4)
    espera = 6
  }

  /* ---------- Gestos ---------- */
  const dedos = new Map()
  let recorrido = 0
  let pinza = 0
  const abajo = (e) => {
    if (e.button) return
    dedos.set(e.pointerId, [e.clientX, e.clientY])
    canvas.setPointerCapture(e.pointerId)
    arrastra = true
    recorrido = 0
    vel.lon = vel.lat = 0
    pinza = 0
  }
  const mueve = (e) => {
    const d = dedos.get(e.pointerId)
    if (!d) {
      if (e.pointerType !== 'touch') pasando = e
      return
    }
    const dx = e.clientX - d[0]
    const dy = e.clientY - d[1]
    dedos.set(e.pointerId, [e.clientX, e.clientY])
    recorrido += Math.abs(dx) + Math.abs(dy)
    if (dedos.size === 2) {
      const [a, b] = [...dedos.values()]
      const dist = Math.hypot(a[0] - b[0], a[1] - b[1])
      if (pinza) fijarZoom((meta.zoom * dist) / pinza)
      pinza = dist
      return
    }
    const k = 1 / (base * vista.zoom * RAD)
    vel.lon = -dx * k
    vel.lat = dy * k
    meta.lon += vel.lon
    meta.lat = THREE.MathUtils.clamp(meta.lat + vel.lat, -75, 75)
    espera = 5
    canvas.style.cursor = 'grabbing'
  }
  const arriba = (e) => {
    if (!dedos.delete(e.pointerId)) return
    arrastra = dedos.size > 0
    canvas.style.cursor = 'grab'
    if (e.type === 'pointerup' && recorrido < 7) {
      const id = paisEn(e)
      if (id) onElegir(id)
    }
  }
  const sale = () => {
    pasando = null
    onPasar(null)
  }
  // La rueda sola sigue pasando de pantalla; con Ctrl (o pellizco) acerca el globo
  const rueda = (e) => {
    if (!e.ctrlKey) return
    e.preventDefault()
    e.stopPropagation()
    fijarZoom(meta.zoom * Math.exp(-e.deltaY * 0.006))
  }
  const doble = () => fijarZoom(meta.zoom * 1.6)
  const toque = (e) => e.stopPropagation()
  canvas.addEventListener('pointerdown', abajo)
  canvas.addEventListener('pointermove', mueve)
  canvas.addEventListener('pointerup', arriba)
  canvas.addEventListener('pointercancel', arriba)
  canvas.addEventListener('pointerleave', sale)
  canvas.addEventListener('wheel', rueda, { passive: false })
  canvas.addEventListener('dblclick', doble)
  canvas.addEventListener('touchstart', toque, { passive: true })
  canvas.style.cursor = 'grab'

  /* ---------- Bucle ---------- */
  const nitidez = (k) => () => {
    renderer.setPixelRatio(Math.max(0.75, renderer.getPixelRatio() * k))
    medir()
  }
  const ritmo = vigilar({ limite: modesto ? 0.045 : 0.027, rebajas: [nitidez(0.8), nitidez(0.7)], rendirse: onLento })
  let avisado = false
  function cuadro(ahora) {
    if (!vivo) return
    raf = requestAnimationFrame(cuadro)
    // En equipos modestos basta con 30 cuadros por segundo
    if (modesto && ahora - antes < 28) return
    ritmo((ahora - antes) / 1000)
    const dt = Math.min(0.05, (ahora - antes) / 1000)
    antes = ahora
    const ir = (v) => 1 - Math.exp(-dt * v)
    if (!quieto) uT.value += dt

    espera -= dt
    if (!arrastra) {
      if (Math.abs(vel.lon) > 0.01) {
        meta.lon += vel.lon
        vel.lon *= Math.exp(-dt * 4)
      }
      if (!quieto && !elegido && espera <= 0) meta.lon += dt * 2.6
    }
    vista.lon += (meta.lon - vista.lon) * ir(arrastra ? 26 : 3.6)
    vista.lat += (meta.lat - vista.lat) * ir(arrastra ? 26 : 3.6)
    vista.zoom += (meta.zoom - vista.zoom) * ir(4)

    globo.rotation.set(vista.lat * RAD, -Math.PI / 2 - vista.lon * RAD, 0)
    if (!quieto) anillo.rotation.z += dt * 0.02
    const t = (base * vista.zoom * Math.tan((FOV * RAD) / 2)) / (alto / 2)
    camara.position.z = 1 / Math.sin(Math.atan(t))
    uZoom.value = 1 / Math.pow(vista.zoom, 0.6)
    anillo.material.opacity = 0.5 * THREE.MathUtils.clamp(2 - vista.zoom, 0, 1)

    // Cambio de indicador: se apaga, se vuelve a dibujar y se enciende
    if (pendiente) {
      uVer.value = Math.max(0, uVer.value - dt * 4)
      if (uVer.value === 0) {
        armar(pendiente)
        pendiente = null
        uSube.value = quieto ? 1 : 0
      }
    } else if (listo) {
      uVer.value = Math.min(1, uVer.value + dt * 1.6)
      uSube.value += (1 - uSube.value) * ir(2.4)
    }
    matMundo.uniforms.uVer.value = uVer.value
    if (listo) matMundo.uniforms.uListo.value = Math.min(1, matMundo.uniforms.uListo.value + dt * 1.5)
    const brillo = elegido ? (quieto ? 0.75 : 0.86 + 0.14 * Math.sin(uT.value * 2.6)) : 0
    matMundo.uniforms.uSelF.value += (brillo - matMundo.uniforms.uSelF.value) * ir(5)

    globo.updateMatrixWorld()
    camara.updateMatrixWorld()
    if (pasando && !arrastra) {
      const id = paisEn(pasando)
      canvas.style.cursor = id ? 'pointer' : 'grab'
      const c = canvas.getBoundingClientRect()
      onPasar(id && { id, x: pasando.clientX - c.left, y: pasando.clientY - c.top })
      pasando = null
    }
    if (elegido) {
      tmp.copy(punto(...porId.get(elegido).p, 1.01)).applyMatrix4(globo.matrixWorld)
      const visible = tmp.z > 0.12
      tmp.project(camara)
      etiqueta.style.transform = `translate(${((tmp.x + 1) / 2) * ancho}px, ${((1 - tmp.y) / 2) * alto}px)`
      etiqueta.style.opacity = visible ? 1 : 0
    } else etiqueta.style.opacity = 0
    renderer.render(escena, camara)
    // La foto se va cuando el globo ya tiene su mapa y sus colores
    if (!avisado && uVer.value > 0.5) {
      avisado = true
      onListo()
    }
  }
  raf = requestAnimationFrame(cuadro)

  return {
    capa(items) {
      pendiente = items
    },
    elegir(id) {
      const mueveA = id && id !== elegido
      elegido = id
      if (!id) {
        meta.zoom = 1
        meta.lat = 14
        espera = 1
        return
      }
      const { c, g, t } = marca
      g.clearRect(0, 0, c.width, c.height)
      const f = formas.filter((x) => x.id === id)
      for (const x of f) {
        trazar(g, x, c.width / 360)
        g.fillStyle = 'rgba(255, 255, 255, 0.42)'
        g.fill('evenodd')
        g.shadowColor = '#ffffff'
        g.shadowBlur = 14
        g.strokeStyle = '#23401b'
        g.lineWidth = 2.6
        g.stroke()
        g.shadowBlur = 0
      }
      t.needsUpdate = true
      if (mueveA) {
        const [lon, lat] = porId.get(id).p
        vel.lon = 0
        // Camino más corto alrededor del globo
        meta.lon = vista.lon + ((((lon - vista.lon) % 360) + 540) % 360) - 180
        meta.lat = THREE.MathUtils.clamp(lat, -60, 60)
        meta.zoom = Math.max(meta.zoom, 1.35)
      }
    },
    acercar: (k) => fijarZoom(meta.zoom * k),
    girar(d) {
      meta.lon += d
      espera = 5
    },
    cerrar() {
      vivo = false
      cancelAnimationFrame(raf)
      ro.disconnect()
      canvas.removeEventListener('pointerdown', abajo)
      canvas.removeEventListener('pointermove', mueve)
      canvas.removeEventListener('pointerup', arriba)
      canvas.removeEventListener('pointercancel', arriba)
      canvas.removeEventListener('pointerleave', sale)
      canvas.removeEventListener('wheel', rueda)
      canvas.removeEventListener('dblclick', doble)
      canvas.removeEventListener('touchstart', toque)
      limpiar(escena)
      tierra.dispose()
      datos.t.dispose()
      marca.t.dispose()
      renderer.dispose()
    },
  }
}
