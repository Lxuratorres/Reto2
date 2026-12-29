// Se ejecuta en el navegador: fotografía cada maqueta sola, con fondo transparente
import * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js'
import { crearEntorno, mancha, maqueta } from '/src/components/portada/materiales.js'

export async function fotografiar(lista, lado) {
  const c = document.createElement('canvas')
  const gl = new THREE.WebGLRenderer({ canvas: c, antialias: true, alpha: true })
  gl.toneMapping = THREE.NeutralToneMapping
  gl.shadowMap.enabled = true
  gl.setSize(lado * 2, lado * 2, false)
  const cargador = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
  const fotos = []
  for (const [archivo, nombre] of lista) {
    const escena = new THREE.Scene()
    escena.environment = crearEntorno(gl).texture
    escena.environmentIntensity = 0.8
    const sol = new THREE.DirectionalLight('#fff6e0', 2.7)
    sol.position.set(-5.2, 8, 9)
    sol.castShadow = true
    sol.shadow.mapSize.setScalar(2048)
    sol.shadow.normalBias = 0.012
    Object.assign(sol.shadow.camera, { left: -1.6, right: 1.6, top: 1.6, bottom: -1.6, near: 1, far: 24 })
    escena.add(sol)
    const { scene } = await cargador.loadAsync(archivo)
    const m = scene.getObjectByName(nombre)
    m.material = maqueta({ vertexColors: true })
    m.castShadow = m.receiveShadow = true
    escena.add(m)
    const s = new THREE.Mesh(new THREE.PlaneGeometry(2.7, 1.7).rotateX(-Math.PI / 2), mancha('#1f4a22', 0.42))
    s.position.y = -0.52
    escena.add(s)
    const cam = new THREE.PerspectiveCamera(9, 1, 5, 40)
    cam.position.set(0, 3.5 + 0.28, 14.5)
    cam.lookAt(0, 0.28, 0)
    gl.render(escena, cam)
    const f = Object.assign(document.createElement('canvas'), { width: lado, height: lado })
    const x = f.getContext('2d')
    x.imageSmoothingQuality = 'high'
    x.drawImage(c, 0, 0, lado, lado)
    fotos.push(f.toDataURL('image/webp', 0.86).split(',')[1])
  }
  return fotos
}
