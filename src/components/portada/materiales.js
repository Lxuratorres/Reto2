import * as THREE from 'three'

const RUIDO = /* glsl */ `
float azar(vec3 p) { p = fract(p * .3183099 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float ruido(vec3 x) {
  vec3 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f);
  return mix(mix(mix(azar(i), azar(i + vec3(1,0,0)), f.x), mix(azar(i + vec3(0,1,0)), azar(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(azar(i + vec3(0,0,1)), azar(i + vec3(1,0,1)), f.x), mix(azar(i + vec3(0,1,1)), azar(i + vec3(1,1,1)), f.x), f.y), f.z);
}`

// La sombra propia viene horneada en uv.x y lo áspero de cada pieza en uv.y
export function maqueta(datos, brillo = { value: 0 }) {
  const m = new THREE.MeshStandardMaterial(datos)
  m.onBeforeCompile = (s) => {
    s.uniforms.uBrillo = brillo
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vDato;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvDato = uv;')
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vDato;\nuniform float uBrillo;')
      .replace('#include <roughnessmap_fragment>', `float roughnessFactor = roughness${datos.roughness === undefined ? ' * vDato.y' : ''};`)
      .replace(
        '#include <aomap_fragment>',
        `float oc = smoothstep(.04, .94, vDato.x);
        reflectedLight.indirectDiffuse *= oc * mix(vec3(.86, 1.04, .84), vec3(1.), oc);
        reflectedLight.indirectSpecular *= oc * oc;
        reflectedLight.directDiffuse *= .45 + .55 * oc;
        totalEmissiveRadiance += diffuseColor.rgb * max(uBrillo, 0.) * oc;
        reflectedLight.indirectDiffuse *= 1. + min(uBrillo, 0.) * 1.6;
        reflectedLight.directDiffuse *= 1. + min(uBrillo, 0.) * 1.6;`,
      )
  }
  m.customProgramCacheKey = () => `maqueta${datos.roughness}`
  return m
}

// Plástico transparente sin pasada extra: de frente deja ver, de canto se marca
export function transparente(color, dentro = 0.3) {
  const m = new THREE.MeshPhysicalMaterial({ color, roughness: 0.06, transparent: true, side: THREE.DoubleSide, envMapIntensity: 1.5, depthWrite: false })
  m.onBeforeCompile = (s) => {
    s.fragmentShader = s.fragmentShader.replace(
      '#include <opaque_fragment>',
      `float canto = 1. - abs(dot(normal, normalize(vViewPosition)));
      float luz = max(outgoingLight.r, max(outgoingLight.g, outgoingLight.b));
      diffuseColor.a = clamp(${dentro.toFixed(2)} + .75 * pow(canto, 2.2) + .5 * smoothstep(.85, 2.2, luz), 0., .97);
      #include <opaque_fragment>`,
    )
  }
  m.customProgramCacheKey = () => `transparente${dentro}`
  return m
}

export function planeta(mapa) {
  const m = new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: 0.4, clearcoat: 0.55, clearcoatRoughness: 0.14 })
  m.onBeforeCompile = (s) => {
    s.uniforms.uMapa = { value: mapa }
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nuniform sampler2D uMapa; varying vec3 vObj; varying vec2 vM; varying mat3 vGiro;')
      .replace('#include <begin_vertex>', `vObj = position; vM = uv; vGiro = normalMatrix;
        vec3 transformed = position * (1. + .022 * smoothstep(.3, .8, texture2D(uMapa, uv).r));`)
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\nuniform sampler2D uMapa; varying vec3 vObj; varying vec2 vM; varying mat3 vGiro; float tierra; ${RUIDO}
        float relieve(vec2 u) { return smoothstep(.15, .85, texture2D(uMapa, u).r) * .03; }
        float hilo(float v) { float w = fwidth(v); return 1. - smoothstep(w * .5, w * 1.6, abs(fract(v - .5) - .5)); }`)
      .replace('#include <color_fragment>', `
        vec4 mm = texture2D(uMapa, vM);
        tierra = smoothstep(.42, .58, mm.g);
        float n = ruido(vObj * 5.) * .6 + ruido(vObj * 13.) * .3 + ruido(vObj * 37.) * .1;
        float lat = abs(vObj.y);
        vec3 mar = mix(vec3(.006, .13, .042), vec3(.02, .27, .09), smoothstep(.25, .8, n) * .7 + .3 * mm.r);
        // Costa clara: el agua se aclara al llegar a la orilla
        mar = mix(mar, vec3(.09, .42, .2), smoothstep(.04, .45, mm.r) * .55);
        float red = max(hilo(vM.x * 24.), hilo(vM.y * 12.)) * (1. - smoothstep(.8, .95, lat));
        mar += vec3(.06, .2, .09) * red * .5;
        vec3 seco = mix(vec3(.3, .52, .16), vec3(.62, .74, .4), smoothstep(.3, .72, n));
        seco = mix(seco, vec3(.84, .9, .76), smoothstep(.8, .93, lat + n * .08));
        diffuseColor.rgb = mix(mar, seco, tierra);`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(.24, .82, tierra);')
      .replace('#include <normal_fragment_maps>', `
        {
          // Pendiente de la costa, medida sobre el mapa en este y norte
          vec2 e = vec2(1. / 1024., 1. / 512.);
          float dx = relieve(vM + vec2(e.x, 0.)) - relieve(vM - vec2(e.x, 0.));
          float dy = relieve(vM + vec2(0., e.y)) - relieve(vM - vec2(0., e.y));
          vec3 o = normalize(vObj);
          float c = max(.12, length(o.xz));
          vec3 este = vec3(o.z, 0., -o.x) / c;
          vec3 sur = cross(este, o);
          vec3 g = este * dx / (e.x * 12.566 * c) - sur * dy / (e.y * 6.283);
          g += (vec3(ruido(vObj * 26. + 7.), ruido(vObj * 26. + 19.), ruido(vObj * 26. + 31.)) - .5) * .3 * tierra;
          normal = normalize(normal - vGiro * g * 1.3);
        }`)
      .replace('#include <clearcoat_normal_fragment_begin>', '#include <clearcoat_normal_fragment_begin>\n material_agua = 1. - tierra;')
      .replace('float tierra;', 'float tierra; float material_agua;')
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n material.clearcoat *= material_agua;')
  }
  return m
}

// Halo de aire alrededor del planeta
export const aire = () => new THREE.ShaderMaterial({
  transparent: true, depthWrite: false,
  vertexShader: 'varying vec3 vN, vP; void main() { vN = normalMatrix * normal; vec4 p = modelViewMatrix * vec4(position, 1.); vP = p.xyz; gl_Position = projectionMatrix * p; }',
  fragmentShader: /* glsl */ `varying vec3 vN, vP; void main() {
    vec3 n = normalize(vN); float c = 1. - max(0., dot(n, normalize(-vP)));
    float a = pow(c, 4.) * .62 + pow(c, 2.) * .03;
    float luz = smoothstep(-.4, 1., dot(n, normalize(vec3(-.5, .75, .5))));
    a *= .35 + .65 * luz;
    gl_FragColor = vec4(vec3(.93, 1., .88), a);
    #include <premultiplied_alpha_fragment>
  }`,
})

// Línea de luz: pulsos que viajan de un actor al siguiente. uSel enciende los tramos de cada uno
export function corriente(uniformes, { halo = false, cortes = [0.353, 0.647], pulsos = 9 } = {}) {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: uniformes,
    vertexShader: 'varying float vU; varying vec3 vN, vP; void main() { vU = uv.x; vN = normalMatrix * normal; vec4 p = modelViewMatrix * vec4(position, 1.); vP = p.xyz; gl_Position = projectionMatrix * p; }',
    fragmentShader: /* glsl */ `
      uniform float uT; uniform vec3 uSel; varying float vU; varying vec3 vN, vP;
      float cerca(float u, float c) { float d = abs(u - c); d = min(d, 1. - d); return exp(-d * d * 42.); }
      void main() {
        float d = max(0., dot(normalize(vN), normalize(-vP)));
        float f = fract(vU * ${pulsos.toFixed(1)} - uT * .55);
        float pulso = pow(f, 6.) * smoothstep(1., .965, f);
        float sel = clamp(uSel.x * cerca(vU, 0.) + uSel.y * cerca(vU, ${cortes[0].toFixed(3)}) + uSel.z * cerca(vU, ${cortes[1].toFixed(3)}), 0., 1.);
        float hay = max(uSel.x, max(uSel.y, uSel.z));
        ${halo
          ? 'float a = pow(d, 2.6) * (.3 + .4 * pulso + .62 * sel) * (1. - .35 * hay * (1. - sel)); gl_FragColor = vec4(vec3(.62, .96, .3), a);'
          : 'vec3 c = mix(vec3(.52, .9, .2), vec3(.97, 1., .84), clamp(pow(d, 2.) * .6 + pulso + sel * .6, 0., 1.)); gl_FragColor = vec4(c, .95 - .45 * hay * (1. - sel));'}
        #include <premultiplied_alpha_fragment>
      }`,
  })
}

// Mancha suave: sombra en el piso o resplandor
export const mancha = (color, fuerza, borde = 1.6) => new THREE.ShaderMaterial({
  transparent: true, depthWrite: false,
  uniforms: { uF: { value: fuerza }, uC: { value: new THREE.Color().setStyle(color, '') } },
  vertexShader: 'varying vec2 v; void main() { v = uv * 2. - 1.; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
  fragmentShader: `uniform float uF; uniform vec3 uC; varying vec2 v; void main() { float d = max(0., 1. - dot(v, v)); gl_FragColor = vec4(uC, pow(d, ${borde.toFixed(1)}) * uF);\n#include <premultiplied_alpha_fragment>\n }`,
})

// Estudio de fotografía: cajas de luz grandes sobre un fondo verde suave
export function crearEntorno(gl) {
  const sala = new THREE.Scene()
  sala.background = new THREE.Color('#8fa585')
  const caja = (w, h, x, y, z, fuerza, tono = '#ffffff') => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(tono).multiplyScalar(fuerza), side: THREE.DoubleSide }))
    m.position.set(x, y, z)
    m.lookAt(0, 0, 0)
    sala.add(m)
  }
  caja(9, 6, -2, 9, 2.5, 4.6)
  caja(3.2, 8, -9, 3, 4, 5, '#fffaf0')
  caja(1.5, 9, 9, 1.5, 1.5, 4.5)
  caja(8, 4, 2, 3, -10, 2.4)
  caja(22, 22, 0, -8, 0, 0.5, '#b9d6ab')
  caja(1.6, 10, 6.6, 0, 6.6, 0.06)
  const pm = new THREE.PMREMGenerator(gl)
  const mapa = pm.fromScene(sala, 0.02, 0.1, 60, { size: 256 })
  sala.traverse((o) => {
    o.geometry?.dispose()
    o.material?.dispose()
  })
  pm.dispose()
  return mapa
}
