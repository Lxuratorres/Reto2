// Solo para scripts/miniaturas.mjs: fotografía los mismos modelos de la escena
import * as THREE from 'three'
import { HDRLoader } from 'three/examples/jsm/loaders/HDRLoader.js'
import { envases } from '../escenas/envases'

export async function fotografiar(lado = 256) {
  await document.fonts.load('700 100px Montserrat')
  const gl = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true })
  gl.toneMapping = THREE.ACESFilmicToneMapping
  gl.setSize(lado, lado)
  const escena = new THREE.Scene()
  const hdr = await new HDRLoader().loadAsync('/plasticos/luz.hdr')
  escena.environment = new THREE.PMREMGenerator(gl).fromEquirectangular(hdr).texture
  const clave = new THREE.DirectionalLight('#fff1d8', 2.4)
  clave.position.set(-3, 4, 5)
  const contra = new THREE.DirectionalLight('#ffc45e', 3)
  contra.position.set(4, 2, -4)
  escena.add(clave, contra)
  const cam = new THREE.PerspectiveCamera(28, 1, 0.1, 20)
  cam.position.set(0, 0.35, 5.9)
  cam.lookAt(0, 0, 0)
  return envases.map((crear) => {
    const m = crear()
    m.rotation.y = -0.35
    escena.add(m)
    gl.render(escena, cam)
    escena.remove(m)
    return gl.domElement.toDataURL('image/webp', 0.92)
  })
}
