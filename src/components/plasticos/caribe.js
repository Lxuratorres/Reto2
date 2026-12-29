import * as THREE from 'three'
import { azar, cuerpo, malla } from '../escenas/base'

export const MAR = -1.55
export const SOL = new THREE.Vector3(0.1, 0.085, -1).normalize()

// Ruido que se repite sin costuras: RG = pendiente de las olas, B = manchas
export function texturaRuido(n = 512) {
  const alto = new Float32Array(n * n)
  const mancha = new Float32Array(n * n)
  const capa = (salida, per, fuerza, semilla, cresta) => {
    const r = azar(semilla)
    const g = Float32Array.from({ length: per * per }, r)
    const paso = n / per
    const peso = Float32Array.from({ length: paso }, (_, i) => {
      const t = i / paso
      return t * t * t * (t * (t * 6 - 15) + 10)
    })
    for (let y = 0; y < n; y++) {
      const j = Math.floor(y / paso)
      const b = peso[y % paso]
      const j0 = j * per
      const j1 = ((j + 1) % per) * per
      for (let i = 0; i < per; i++) {
        const i1 = (i + 1) % per
        const izq = g[j0 + i] * (1 - b) + g[j1 + i] * b
        const der = g[j0 + i1] * (1 - b) + g[j1 + i1] * b
        for (let x = 0; x < paso; x++) {
          const v = izq + (der - izq) * peso[x]
          // Crestas afiladas, como olas pequeñas
          salida[y * n + i * paso + x] += (cresta ? 1 - Math.abs(v * 2 - 1) : v) * fuerza
        }
      }
    }
  }
  ;[[8, 1], [16, 0.55], [32, 0.3], [64, 0.13]].forEach(([p, f], i) => capa(alto, p, f, 11 + i, true))
  ;[[4, 0.5], [8, 0.26], [16, 0.14], [32, 0.07], [64, 0.03]].forEach(([p, f], i) => capa(mancha, p, f, 41 + i, false))
  const d = new Uint8Array(n * n * 4)
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const k = y * n + x
      const dx = alto[y * n + ((x + 1) % n)] - alto[y * n + ((x + n - 1) % n)]
      const dy = alto[((y + 1) % n) * n + x] - alto[((y + n - 1) % n) * n + x]
      d[k * 4] = 127.5 + THREE.MathUtils.clamp(dx * 5, -1, 1) * 127
      d[k * 4 + 1] = 127.5 + THREE.MathUtils.clamp(dy * 5, -1, 1) * 127
      d[k * 4 + 2] = mancha[k] * 255
      d[k * 4 + 3] = 255
    }
  const t = new THREE.DataTexture(d, n, n)
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.minFilter = THREE.LinearMipmapLinearFilter
  t.magFilter = THREE.LinearFilter
  t.generateMipmaps = true
  t.anisotropy = 4
  t.needsUpdate = true
  return t
}

// Mismo cielo para el fondo y para lo que refleja el mar
const cielo = /* glsl */ `
  uniform sampler2D uRuido; uniform float uMal, uT; uniform vec3 uSol;
  vec3 cielo(vec3 d) {
    float h = max(d.y, 0.);
    vec3 borde = mix(vec3(.92, .52, .17), vec3(.55, .28, .07), uMal);
    vec3 medio = mix(vec3(.12, .42, .35), vec3(.24, .155, .045), uMal);
    vec3 arriba = mix(vec3(.018, .16, .135), vec3(.07, .058, .02), uMal);
    float s = max(dot(d, uSol), 0.);
    vec3 lejos = mix(vec3(.22, .48, .37), vec3(.30, .18, .05), uMal);
    vec3 c = mix(lejos, borde, smoothstep(.86, .999, s));
    c = mix(c, medio, smoothstep(.0, .15, h));
    c = mix(c, arriba, smoothstep(.10, .38, h));
    vec2 p = d.xz / (h + .16);
    float n = texture2D(uRuido, p * vec2(.05, .16) + uT * .0015).b * .65 + texture2D(uRuido, p * vec2(.16, .42) - uT * .002).b * .35;
    float nube = smoothstep(mix(.52, .44, uMal), .70, n) * smoothstep(.015, .1, h);
    c = mix(c, mix(vec3(.95, .62, .34), vec3(.40, .26, .09), uMal) * (.4 + .75 * smoothstep(.75, 1., s)), nube * .5);
    vec3 luz = mix(vec3(1., .74, .34), vec3(1., .58, .2), uMal);
    c += luz * (pow(s, 60.) * .16 + pow(s, 700.) * .55 + pow(s, 5000.) * .8) + luz * smoothstep(.99974, .99982, s) * 5.;
    return c;
  }`

export function crearCielo(uniforms) {
  const m = new THREE.Mesh(
    new THREE.SphereGeometry(120, 48, 32),
    new THREE.ShaderMaterial({
      uniforms,
      side: THREE.BackSide,
      depthWrite: false,
      vertexShader: 'varying vec3 vD; void main() { vD = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: `varying vec3 vD; ${cielo}
        void main() { gl_FragColor = vec4(cielo(normalize(vD)), 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        }`,
    }),
  )
  // Se pinta al final: solo donde nada lo tapa
  m.renderOrder = 10
  m.frustumCulled = false
  return m
}

export function crearMar(uniforms) {
  const g = new THREE.PlaneGeometry(240, 130)
  g.rotateX(-Math.PI / 2)
  g.translate(0, MAR, -52)
  const m = new THREE.Mesh(
    g,
    new THREE.ShaderMaterial({
      uniforms,
      vertexShader: /* glsl */ `
        uniform mat4 uEspejoM; varying vec3 vW; varying vec4 vE;
        void main() { vW = position; vE = uEspejoM * vec4(position, 1.); gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }`,
      fragmentShader: /* glsl */ `
        uniform sampler2D uEspejo; uniform float uHayEspejo; varying vec3 vW; varying vec4 vE; ${cielo}
        void main() {
          vec3 V = cameraPosition - vW; float D = length(V); V /= D;
          vec2 p = vW.xz;
          vec2 n = (texture2D(uRuido, p * .19 + uT * vec2(.012, .02)).rg - .5) * 1.1
                 + (texture2D(uRuido, p * .062 - uT * vec2(.009, .004)).rg - .5) * 1.3
                 + (texture2D(uRuido, p.yx * .55 + uT * vec2(-.02, .025)).rg - .5) * .5;
          // Ondas que nacen bajo el envase
          float r = length(p);
          n += p / max(r, .05) * sin(r * 13. - uT * 2.6) * exp(-r * 1.15) * .3;
          n *= .42 / (1. + D * .035);
          vec3 N = normalize(vec3(n.x, 1., n.y));
          vec3 R = reflect(-V, N); R.y = abs(R.y);
          float f = .03 + .97 * pow(1. - max(dot(N, V), 0.), 5.);
          float cerca = smoothstep(26., 4., D);
          vec3 limpia = mix(vec3(.008, .19, .18), vec3(.02, .44, .38), cerca * .6 + n.x * 1.2 + .2);
          vec3 turbia = mix(vec3(.06, .045, .012), vec3(.15, .105, .03), cerca * .5 + n.x * 1.2 + .3);
          vec3 c = mix(limpia, turbia, uMal);
          c = mix(c, cielo(R), f * mix(.72, .5, uMal));
          // Nata de basura fina, solo sin regulación
          float q = texture2D(uRuido, p * .045 + n * .02).b * .6 + texture2D(uRuido, p * .21 + uT * .002).b * .4;
          float nata = smoothstep(.47, .54, q) * uMal;
          float grano = texture2D(uRuido, p * 1.7).b;
          c = mix(c, mix(vec3(.13, .09, .03), vec3(.34, .25, .11), smoothstep(.4, .62, grano)), nata * .85);
          vec4 e = texture2D(uEspejo, vE.xy / vE.w + n * .11);
          c = mix(c, e.rgb / max(e.a, .001), e.a * uHayEspejo * mix(.55, .22, uMal));
          float brillo = max(dot(normalize(R), uSol), 0.);
          c += mix(vec3(1., .80, .42), vec3(.8, .48, .16), uMal) * (pow(brillo, 420.) * 1.5 + pow(brillo, 60.) * .09);
          c = mix(c, cielo(normalize(vec3(-V.x, .004, -V.z))), smoothstep(28., 95., D) * .75);
          gl_FragColor = vec4(c, 1.);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    }),
  )
  m.frustumCulled = false
  return m
}

/* ---------- Murallas y torres de Cartagena ---------- */
function sillares() {
  const c = document.createElement('canvas')
  c.width = c.height = 512
  const g = c.getContext('2d')
  const r = azar(5)
  g.fillStyle = '#7d6a4c'
  g.fillRect(0, 0, 512, 512)
  for (let f = 0; f < 8; f++)
    for (let x = -80 + (f % 2) * 45; x < 512; ) {
      const w = 60 + r() * 50
      const l = 66 + r() * 22
      g.fillStyle = `hsl(${34 + r() * 8} 36% ${l}%)`
      g.fillRect(x + 2, f * 64 + 2, w - 4, 60)
      for (let k = 0; k < 14; k++) {
        g.fillStyle = `rgb(70 50 25 / ${r() * 0.16})`
        g.fillRect(x + 4 + r() * (w - 14), f * 64 + 4 + r() * 50, 2 + r() * 8, 2 + r() * 5)
      }
      x += w
    }
  const t = new THREE.CanvasTexture(c)
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.repeat.set(0.55, 0.55)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 8
  return t
}

export function crearMurallas() {
  const g = new THREE.Group()
  const piedra = new THREE.MeshStandardMaterial({ map: sillares(), roughness: 0.95 })
  const liso = (color) => new THREE.MeshStandardMaterial({ color, roughness: 0.85 })
  const [cal, ocre, teja, sombra] = [liso('#fff0cf'), liso('#e9a83a'), liso('#b9512f'), liso('#3c2c17')]
  const caja = (w, h, d, m, x, y, z) => malla(new THREE.BoxGeometry(w, h, d), m, x, y + h / 2, z)

  const lienzo = (largo, alto, fondo, x, z) => {
    const s = new THREE.Shape([[0, 0], [fondo, 0], [fondo - 0.35, alto], [0.1, alto]].map(([a, b]) => new THREE.Vector2(a, b)))
    const e = malla(new THREE.ExtrudeGeometry(s, { depth: largo, bevelEnabled: false }), piedra, x + largo / 2, 0, z)
    e.rotation.y = -Math.PI / 2
    e.scale.z = 1
    // El talud mira hacia el mar
    const grupo = new THREE.Group()
    grupo.add(e)
    grupo.add(caja(largo, 0.07, 0.1, piedra, x, alto * 0.8, z + fondo - 0.2))
    for (let i = 0; i < Math.floor(largo / 0.75); i++) grupo.add(caja(0.5, 0.2, 0.3, piedra, x - largo / 2 + 0.4 + i * 0.75, alto, z + fondo - 0.55))
    return grupo
  }
  g.add(lienzo(44, 1.0, 1.4, 0, -1.4), lienzo(4.2, 1.18, 2.2, -6.6, -1.2), lienzo(4.6, 1.12, 2, 8.4, -1.2))

  const garita = (x, y, z, e = 1) => {
    const k = new THREE.Group()
    k.add(malla(cuerpo([[-0.35, 0.02], [-0.1, 0.3], [0, 0.36], [0.06, 0.36], [0.08, 0.29], [0.72, 0.29], [0.76, 0.37], [0.83, 0.37], [0.86, 0.3], [1.05, 0.23], [1.18, 0.09], [1.24, 0.03], [1.3, 0.055], [1.36, 0.001]], { seg: 40 }), cal))
    for (const a of [-0.7, 0.25]) {
      const v = caja(0.09, 0.3, 0.05, sombra, Math.sin(a) * 0.285, 0.3, Math.cos(a) * 0.285)
      v.rotation.y = a
      k.add(v)
    }
    k.position.set(x, y, z)
    k.scale.setScalar(e)
    return k
  }
  g.add(garita(-5.1, 1.18, 0.9, 1.15), garita(-8.3, 1.18, 0.9), garita(10.2, 1.12, 0.7))

  // Torre del Reloj
  const t = new THREE.Group()
  t.add(caja(3.4, 1.55, 0.9, ocre, 0, 0, 0), caja(3.6, 0.1, 1, cal, 0, 1.55, 0))
  const arco = new THREE.Shape()
  arco.moveTo(-0.27, 0)
  arco.lineTo(-0.27, 0.7)
  arco.absarc(0, 0.7, 0.27, Math.PI, 0, true)
  arco.lineTo(0.27, 0)
  for (const x of [-1.05, 0, 1.05]) t.add(malla(new THREE.ShapeGeometry(arco, 20), sombra, x, 0.2, 0.46))
  t.add(caja(1.05, 0.85, 0.9, ocre, 0, 1.65, 0), caja(1.2, 0.08, 1, cal, 0, 2.5, 0))
  const reloj = malla(new THREE.CylinderGeometry(0.27, 0.27, 0.05, 32), cal, 0, 2.08, 0.46)
  reloj.rotation.x = Math.PI / 2
  t.add(reloj, caja(0.025, 0.2, 0.02, sombra, 0, 2.08, 0.5))
  const aguja = caja(0.14, 0.025, 0.02, sombra, 0.06, 2.07, 0.5)
  t.add(aguja)
  t.add(malla(new THREE.CylinderGeometry(0.42, 0.45, 0.65, 8), ocre, 0, 2.9), malla(new THREE.CylinderGeometry(0.5, 0.5, 0.07, 8), cal, 0, 3.25))
  t.add(malla(new THREE.ConeGeometry(0.44, 1.1, 8), teja, 0, 3.83), malla(new THREE.SphereGeometry(0.05, 12, 8), cal, 0, 4.42))
  t.position.set(5.2, 0.3, -2.4)
  g.add(t)

  // Cúpula de San Pedro Claver y casas detrás de la muralla
  const c = new THREE.Group()
  c.add(malla(new THREE.CylinderGeometry(0.85, 0.85, 0.75, 8), cal, 0, 1.7), malla(new THREE.CylinderGeometry(0.95, 0.95, 0.08, 8), ocre, 0, 2.1))
  c.add(malla(new THREE.SphereGeometry(0.84, 40, 20, 0, Math.PI * 2, 0, Math.PI / 2), teja, 0, 2.13))
  c.add(malla(new THREE.CylinderGeometry(0.15, 0.17, 0.32, 8), cal, 0, 3.08), malla(new THREE.ConeGeometry(0.2, 0.26, 8), teja, 0, 3.37))
  c.position.set(-9.8, 0.1, -3)
  g.add(c)
  const r = azar(19)
  const tonos = ['#e9a83a', '#fff0cf', '#d9704a', '#7fae8a', '#f0cf7a', '#c98a5a'].map(liso)
  for (let x = -20; x < 21; x += 1.25) {
    if (Math.abs(x - 5.2) < 2.2 || Math.abs(x + 9.8) < 1.2) continue
    const h = 1.25 + r() * 0.55
    g.add(caja(1.15, h, 1, tonos[Math.floor(r() * 6)], x, 0, -3.4))
    const techo = malla(new THREE.CylinderGeometry(0.02, 0.86, 0.34, 4), teja, x, h + 0.17, -3.4)
    techo.rotation.y = Math.PI / 4
    g.add(techo)
    for (const v of [-0.3, 0.05, 0.4]) g.add(caja(0.12, 0.24, 0.03, sombra, x + v, h - 0.42, -2.89))
  }
  g.position.set(0, MAR, -27)
  return g
}

/* ---------- Manglar ---------- */
export function crearManglar() {
  const g = new THREE.Group()
  const corteza = new THREE.MeshStandardMaterial({ color: '#6b4a2e', roughness: 0.9 })
  const hoja = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.45, side: THREE.DoubleSide })
  // Hoja doblada por el centro, con borde nítido
  const h = new THREE.BufferGeometry()
  const pts = [[0, 0, 0], [0.45, 0.1, 0.26], [1, 0, 0], [0.45, 0.1, -0.26], [0.5, -0.03, 0]]
  h.setAttribute('position', new THREE.Float32BufferAttribute([0, 1, 4, 1, 2, 4, 2, 3, 4, 3, 0, 4].flatMap((i) => pts[i]), 3))
  h.computeVertexNormals()
  const tonos = ['#2f6b35', '#3f8a43', '#5aa04c', '#83b75a', '#2b5d3a'].map((c) => new THREE.Color(c))
  const o = new THREE.Object3D()

  const arbol = (semilla, hojas) => {
    const r = azar(semilla)
    const a = new THREE.Group()
    const tubo = (ps, radio) => a.add(malla(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(ps.map((p) => new THREE.Vector3(...p))), 14, radio, 6), corteza))
    for (let i = 0; i < 13; i++) {
      const t = (i / 13) * Math.PI * 2 + r() * 0.3
      const d = 0.45 + r() * 0.5
      const y = 0.42 + r() * 0.3
      tubo([[0, y, 0], [Math.cos(t) * d * 0.55, y * 0.9, Math.sin(t) * d * 0.55], [Math.cos(t) * d * 0.92, y * 0.35, Math.sin(t) * d * 0.92], [Math.cos(t) * d, -0.15, Math.sin(t) * d]], 0.02 + r() * 0.012)
    }
    tubo([[0, 0.4, 0], [0.03, 0.8, 0], [-0.04, 1.3, 0.02]], 0.06)
    const copas = Array.from({ length: 9 }, (_, i) => {
      const t = (i / 9) * Math.PI * 2 + r()
      const d = i ? 0.35 + r() * 0.5 : 0
      const p = [Math.cos(t) * d, 1.05 + r() * 0.55 - d * 0.2, Math.sin(t) * d * 0.8]
      tubo([[0, 0.7, 0], [p[0] * 0.5, p[1] * 0.8, p[2] * 0.5], p], 0.022)
      return p
    })
    const m = new THREE.InstancedMesh(h, hoja, hojas)
    for (let i = 0; i < hojas; i++) {
      const p = copas[i % 9]
      const [t, f] = [r() * Math.PI * 2, Math.acos(2 * r() - 1)]
      const d = 0.34 * Math.cbrt(r())
      o.position.set(p[0] + Math.sin(f) * Math.cos(t) * d * 1.25, p[1] + Math.cos(f) * d * 0.75, p[2] + Math.sin(f) * Math.sin(t) * d)
      o.rotation.set((r() - 0.5) * 1.2, r() * 7, 0.2 + r() * 0.7)
      o.scale.setScalar(0.1 + r() * 0.07)
      o.updateMatrix()
      m.setMatrixAt(i, o.matrix)
      m.setColorAt(i, tonos[Math.floor(r() * 5)])
    }
    a.add(m)
    return a
  }
  const n = window.innerWidth < 900 ? 300 : 560
  for (const [x, z, e, s] of [[-7.1, -14, 0.95, 3], [-9, -15, 1.15, 8], [-11.4, -14, 1, 14], [8.2, -14, 0.95, 21], [10.2, -13.5, 1.1, 27], [12.4, -15, 1.1, 33]]) {
    const a = arbol(s, n)
    a.position.set(x, MAR, z)
    a.scale.setScalar(e)
    g.add(a)
  }
  g.userData.hoja = hoja
  return g
}
