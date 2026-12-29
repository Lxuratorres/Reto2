// Modela los objetos y los guarda comprimidos en public/portada3d/objetos.glb
// Uso: node scripts/portada3d/crear.mjs
import { fork } from 'node:child_process'
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { Document, NodeIO } from '@gltf-transform/core'
import { EXTMeshoptCompression, KHRMeshQuantization } from '@gltf-transform/extensions'
import { dedup, prune, quantize, reorder, simplifyPrimitive, weld, weldPrimitive } from '@gltf-transform/functions'
import { MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer'
import { bolsa } from './bolsa.mjs'
import { botella, galon, pvc } from './piezas.mjs'

const taller = { botella, galon, pvc, bolsa }
const mesa = 'node_modules/.cache/portada3d'
mkdirSync(mesa, { recursive: true })

// Cada objeto se modela en su propio proceso; «crear.mjs bolsa» rehace solo uno
const [cual, soloHacer] = process.argv.slice(2)
if (soloHacer) {
  const antes = Date.now()
  for (const [nombre, g] of Object.entries(taller[cual]())) {
    const lista = [g.attributes.position.array, g.attributes.normal.array, g.attributes.uv.array].map((x) => new Float32Array(x))
    writeFileSync(`${mesa}/${cual}.${nombre}.json`, JSON.stringify([...lista, new Uint32Array(g.index.array)].map((x) => Buffer.from(x.buffer).toString('base64'))))
    g.computeBoundingBox()
    const { min, max } = g.boundingBox
    console.log(nombre, g.attributes.position.count, 'puntos', [min, max].map((v) => v.toArray().map((x) => x.toFixed(2)).join(' ')).join(' | '))
  }
  console.log(cual, Date.now() - antes, 'ms')
  process.exit()
}
await Promise.all(
  (cual ? [cual] : Object.keys(taller)).map(
    (t) => new Promise((si, no) => fork(process.argv[1], [t, 'hacer']).on('exit', (c) => (c ? no(new Error(t)) : si()))),
  ),
)

const doc = new Document()
const buf = doc.createBuffer()
const escena = doc.createScene()
for (const archivo of readdirSync(mesa)) {
  const nombre = archivo.split('.')[1]
  const [p, n, uv, idx] = JSON.parse(readFileSync(`${mesa}/${archivo}`, 'utf8')).map((x) => new Uint8Array(Buffer.from(x, 'base64')).buffer)
  // La sombra horneada se suaviza entre vecinos para que no marque los triángulos
  const luz = new Float32Array(uv)
  const lados = new Uint32Array(idx)
  for (let k = 0; k < 5; k++) {
    const s = new Float32Array(luz.length / 2)
    const c = new Uint8Array(luz.length / 2)
    for (let t = 0; t < lados.length; t++) {
      const a = lados[t]
      const b = lados[t % 3 === 2 ? t - 2 : t + 1]
      s[a] += luz[b * 2]
      s[b] += luz[a * 2]
      c[a]++
      c[b]++
    }
    for (let i = 0; i < s.length; i++) if (c[i]) luz[i * 2] = luz[i * 2] * 0.35 + (s[i] / c[i]) * 0.65
  }
  const dato = (a, tipo) => doc.createAccessor().setType(tipo).setArray(a).setBuffer(buf)
  const prim = doc
    .createPrimitive()
    .setAttribute('POSITION', dato(new Float32Array(p), 'VEC3'))
    .setAttribute('NORMAL', dato(new Float32Array(n), 'VEC3'))
    .setAttribute('TEXCOORD_0', dato(luz, 'VEC2'))
    .setIndices(dato(new Uint32Array(idx), 'SCALAR'))
  escena.addChild(doc.createNode(nombre).setMesh(doc.createMesh(nombre).addPrimitive(prim)))
}
await Promise.all([MeshoptEncoder.ready, MeshoptSimplifier.ready])
// Las tapas ya vienen justas: simplificarlas rompe las estrías
for (const m of doc.getRoot().listMeshes()) {
  const [p] = m.listPrimitives()
  weldPrimitive(p)
  if (!m.getName().includes('tapa')) simplifyPrimitive(p, { simplifier: MeshoptSimplifier, ratio: 0.36, error: 0.0004 })
}
await doc.transform(
  weld(),
  dedup(),
  prune(),
  reorder({ encoder: MeshoptEncoder }),
  quantize({ quantizePosition: 14, quantizeNormal: 12, quantizeTexcoord: 10 }),
)
doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.QUANTIZE })
const io = new NodeIO().registerExtensions([EXTMeshoptCompression, KHRMeshQuantization]).registerDependencies({ 'meshopt.encoder': MeshoptEncoder })
const glb = await io.writeBinary(doc)
writeFileSync('public/portada3d/objetos.glb', glb)
const tri = doc.getRoot().listMeshes().reduce((s, m) => s + m.listPrimitives()[0].getIndices().getCount() / 3, 0)
console.log('objetos.glb', Math.round(glb.length / 1024), 'KB', tri, 'triángulos')
