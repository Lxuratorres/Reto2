import * as THREE from 'three'

// Ruido 3D: manchas, rayones y arrugas sin descargar texturas.
// Cada punto guarda la pendiente (xyz) y la altura (w), y se repite sin costura
function texturaRuido(N = 64) {
  const alto = new Float32Array(N ** 3)
  let s = 11
  const azar = () => (s = (s * 16807) % 2147483647) / 2147483647
  for (const [celdas, peso] of [[8, 0.62], [16, 0.38]]) {
    const red = Float32Array.from({ length: celdas ** 3 }, azar)
    const c = Array.from({ length: N }, (_, i) => {
      const x = (i / N) * celdas
      const f = x % 1
      const a = Math.floor(x)
      return [a, (a + 1) % celdas, f * f * f * (f * (f * 6 - 15) + 10)]
    })
    for (let z = 0, o = 0; z < N; z++)
      for (let y = 0; y < N; y++)
        for (let x = 0; x < N; x++, o++) {
          const [x0, x1, u] = c[x]
          const [y0, y1, v] = c[y]
          const [z0, z1, w] = c[z]
          const r = (i, j, k) => red[i + celdas * (j + celdas * k)]
          const capa = (k) => {
            const a = r(x0, y0, k) + (r(x1, y0, k) - r(x0, y0, k)) * u
            return a + (r(x0, y1, k) + (r(x1, y1, k) - r(x0, y1, k)) * u - a) * v
          }
          const a = capa(z0)
          alto[o] += (a + (capa(z1) - a) * w) * peso
        }
  }
  const datos = new Uint16Array(N ** 3 * 4)
  const en = (x, y, z) => alto[((x + N) % N) + N * (((y + N) % N) + N * ((z + N) % N))]
  const h = THREE.DataUtils.toHalfFloat
  for (let z = 0, o = 0; z < N; z++)
    for (let y = 0; y < N; y++)
      for (let x = 0; x < N; x++, o += 4) {
        // Pendiente medida en celdas grandes del ruido
        datos[o] = h((en(x + 1, y, z) - en(x - 1, y, z)) * 4)
        datos[o + 1] = h((en(x, y + 1, z) - en(x, y - 1, z)) * 4)
        datos[o + 2] = h((en(x, y, z + 1) - en(x, y, z - 1)) * 4)
        datos[o + 3] = h(en(x, y, z))
      }
  const t = new THREE.Data3DTexture(datos, N, N, N)
  t.format = THREE.RGBAFormat
  t.type = THREE.HalfFloatType
  t.minFilter = t.magFilter = THREE.LinearFilter
  t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping
  t.needsUpdate = true
  return t
}
let tejido = null

const RUIDO = /* glsl */ `
varying vec3 vObj;
varying vec2 vOc;
uniform highp sampler3D uRuido;
float capas(vec3 p) { return texture(uRuido, p / 8.).w; }
// Pendiente de una capa de relieve con frecuencia f
vec3 pend(vec3 p, vec3 f) { return texture(uRuido, p * f / 8.).xyz * f; }
`

/* relieve: pendiente(p) en GLSL · color: retoca diffuseColor y roughnessFactor
   pasaLuz: cuánta luz deja pasar la pared · filo: el plástico se ve más oscuro de canto */
function material(datos, { relieve, fuerza = 0, color = '', pasaLuz = 0, filo = 0, dentro = 0.4 } = {}) {
  const m = new THREE.MeshPhysicalMaterial(datos)
  m.onBeforeCompile = (s) => {
    s.uniforms.uRuido = { value: tejido }
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vObj;\nvarying vec2 vOc;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvObj = (modelMatrix * vec4(position, 1.)).xyz; vOc = uv;')
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\n${RUIDO}\n${relieve ? `vec3 relieve(vec3 p) { ${relieve} }` : ''}`)
      .replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>\n{ vec3 p = vObj; ${color} }`)
      .replace(
        '#include <clearcoat_normal_fragment_begin>',
        `#include <clearcoat_normal_fragment_begin>
        ${relieve ? `{
          vec3 g = (viewMatrix * vec4(relieve(vObj), 0.)).xyz * ${fuerza.toFixed(5)};
          normal = normalize(normal - (g - dot(g, normal) * normal));
          #ifdef USE_CLEARCOAT
          clearcoatNormal = normal;
          #endif
        }` : ''}
        ${filo ? `diffuseColor.rgb = pow(diffuseColor.rgb, vec3(1. + ${filo.toFixed(2)} * (1. / max(.16, abs(dot(normal, normalize(vViewPosition)))) - 1.)));` : ''}`,
      )
      .replace(
        '#include <lights_fragment_maps>',
        `#include <lights_fragment_maps>
        {
          // La luz del entorno entra solo donde el objeto no se tapa a sí mismo
          float oc = gl_FrontFacing ? vOc.x : ${dentro.toFixed(2)};
          float br = clamp(oc * oc * 1.25 - .06, 0., 1.);
          irradiance = irradiance * oc * .34 ${pasaLuz ? `+ getIBLIrradiance(-geometryNormal) * ${pasaLuz.toFixed(2)} * (.4 + .6 * oc)` : ''};
          radiance *= br;
          #ifdef USE_CLEARCOAT
          clearcoatRadiance *= br;
          #endif
        }`,
      )
      // Los brillos vienen de las cajas de luz del estudio, no de las luces de sombra
      .replace(
        '#include <lights_fragment_end>',
        `#include <lights_fragment_end>
        reflectedLight.directSpecular = vec3(0.);
        #ifdef USE_CLEARCOAT
        clearcoatSpecularDirect = vec3(0.);
        #endif`,
      )
  }
  m.customProgramCacheKey = () => JSON.stringify([relieve, fuerza, color, pasaLuz, filo, dentro])
  return m
}

export function crearMateriales() {
  tejido ??= texturaRuido()
  const pvc = material(
    { color: '#119be0', roughness: 0.34, clearcoat: 0.5, clearcoatRoughness: 0.17, ior: 1.53 },
    {
      relieve: 'return pend(p, vec3(5.)) + pend(p, vec3(38.)) * .1;',
      fuerza: 0.004,
      // Uso real: tono desigual, roces claros y suciedad en puntos, como en la foto
      color: `
        float n = capas(p * 2.3);
        diffuseColor.rgb *= .86 + .28 * n;
        float roce = smoothstep(.6, .78, capas(p * vec3(9., 26., 11.) + 4.));
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.33, .62, .82), roce * .13);
        float mugre = smoothstep(.54, .72, capas(p * 1.9 + 11.)) * smoothstep(.5, .74, capas(p * 19.));
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.1, .075, .05), mugre * .5);
        roughnessFactor = clamp(roughnessFactor + (n - .5) * .3 + mugre * .3 + roce * .12, .12, 1.);`,
      pasaLuz: 0.05,
      dentro: 0.3,
    },
  )
  const pead = material(
    { color: '#fbfcfc', roughness: 0.38, clearcoat: 0.4, clearcoatRoughness: 0.24, ior: 1.54 },
    {
      relieve: 'return pend(p, vec3(3.)) * 2. + pend(p, vec3(46.)) * .3;',
      fuerza: 0.0026,
      color: 'roughnessFactor += (capas(p * 6.) - .5) * .14;',
      pasaLuz: 0.5,
    },
  )
  const peadTapa = material({ color: '#fbfcfc', roughness: 0.3, clearcoat: 0.3, clearcoatRoughness: 0.25 }, { pasaLuz: 0.3 })
  const pet = material(
    {
      color: '#f3f8fe', roughness: 0.03, transmission: 1, thickness: 0.07, ior: 1.5, specularIntensity: 1,
      side: THREE.DoubleSide, envMapIntensity: 1.7,
    },
    { relieve: 'return pend(p, vec3(4.));', fuerza: 0.006, filo: 2.6, dentro: 0.75 },
  )
  const petTapa = material({ color: '#0f5fc4', roughness: 0.3, clearcoat: 0.45, clearcoatRoughness: 0.16 }, { pasaLuz: 0.05 })
  const bolsa = material(
    {
      color: '#86bdf4', roughness: 0.27, transmission: 0.74, thickness: 0.02, ior: 1.3, clearcoat: 0.55, clearcoatRoughness: 0.2,
      side: THREE.DoubleSide, envMapIntensity: 1.1,
    },
    {
      relieve: 'vec3 q = p + vec3(p.y * .12, 0., 0.); return pend(q, vec3(8., 1.5, 8.)) * 1.3 + pend(p + 3., vec3(15., 7., 15.)) * .45 + pend(p, vec3(40., 26., 40.)) * .05;',
      fuerza: 0.022,
      color: 'if (vOc.y < .5) discard;',
      pasaLuz: 0.6,
      filo: 0.4,
      dentro: 0.55,
    },
  )
  return { 'pvc-': pvc, 'pead-cuerpo': pead, 'pead-tapa': peadTapa, 'pet-cuerpo': pet, 'pet-tapa': petTapa, 'bolsa-': bolsa }
}

// Estudio de fotografía: cajas de luz grandes sobre un fondo verde suave
export function crearEntorno(gl) {
  const sala = new THREE.Scene()
  sala.background = new THREE.Color('#7f9279')
  const caja = (w, h, x, y, z, fuerza, tono = '#ffffff') => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(tono).multiplyScalar(fuerza), side: THREE.DoubleSide }))
    m.position.set(x, y, z)
    m.lookAt(0, 0, 0)
    sala.add(m)
  }
  caja(9, 6, -2, 9, 2.5, 5.2)
  caja(3.2, 9, -9, 2.5, 3.5, 5.5, '#fffaf0')
  caja(1.5, 9, 9, 1.5, 1.5, 6)
  caja(7, 1.3, 1.5, 3.6, 10, 1.9)
  caja(8, 4, 2, 3, -10, 2.2)
  caja(22, 22, 0, -8, 0, 0.42, '#c5dbbe')
  // Banderas negras: dibujan el contorno en lo blanco y lo transparente
  caja(1.6, 10, 6.6, 0, 6.6, 0.03)
  caja(1.6, 10, -5.2, 0, 8.4, 0.05)
  caja(2, 10, 7.6, 0, -5.4, 0.04)
  caja(2, 10, -7.6, 0, -5.4, 0.04)
  const pm = new THREE.PMREMGenerator(gl)
  const mapa = pm.fromScene(sala, 0.012, 0.1, 60, { size: 512 })
  sala.traverse((o) => {
    o.geometry?.dispose()
    o.material?.dispose()
  })
  pm.dispose()
  return mapa
}
