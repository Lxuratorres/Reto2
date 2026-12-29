// Modela la escena de la portada y la guarda comprimida en public/portada3d/ecosistema.glb,
// junto con el mapa de relieve del planeta (tierra.webp).
// Uso: node scripts/portada3d/crear.mjs            (todo)
//      node scripts/portada3d/crear.mjs empresas   (rehace solo una pieza)
import { fork } from 'node:child_process'
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { Document, NodeIO } from '@gltf-transform/core'
import { EXTMeshoptCompression, KHRMeshQuantization } from '@gltf-transform/extensions'
import { dedup, prune, quantize, reorder, simplifyPrimitive, weld, weldPrimitive } from '@gltf-transform/functions'
import { MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer'
import { comunidad, empresas, nuevos, playa, recicladores } from './maquetas.mjs'
import { bosque, carton, hojita } from './planeta.mjs'
import { botella, galon } from './piezas.mjs'

const uno = (nombre, f) => () => ({ [nombre]: f() })
const taller = {
  comunidad: uno('comunidad', comunidad),
  recicladores: uno('recicladores', recicladores),
  empresas: uno('empresas', empresas),
  bosque: uno('bosque', bosque),
  carton: uno('carton', carton),
  hojita: uno('hojita', hojita),
  botella,
  galon,
  playa: uno('playa', playa),
  nuevos: uno('nuevos', nuevos),
}
// La portada carga lo suyo; estas dos maquetas las usan otras secciones
const ARCHIVOS = { ecosistema: (n) => !['playa', 'nuevos'].includes(n), playa: (n) => n === 'playa', nuevos: (n) => n === 'nuevos' }
// La botella y el galón traen mucho detalle y aquí se ven pequeños: basta una parte de los triángulos [cuántos quedan, cuánto puede moverse la forma]
const RATIO = {
  'pet-cuerpo': [0.05, 0.004], 'pet-tapa': [0.12, 0.004], 'pead-cuerpo': [0.05, 0.004], 'pead-tapa': [0.12, 0.004], 'pead-tapa-aro': [0.3, 0.004],
}
const mesa = 'node_modules/.cache/portada3d-ecosistema'
mkdirSync(mesa, { recursive: true })

const [cual, soloHacer] = process.argv.slice(2)
if (soloHacer) {
  const antes = Date.now()
  for (const [nombre, g] of Object.entries(taller[cual]())) {
    const a = g.attributes
    const lista = [a.position, a.normal, a.uv, a.color].map((x) => new Float32Array(x?.array ?? 0))
    writeFileSync(`${mesa}/${cual}.${nombre}.json`, JSON.stringify([...lista, new Uint32Array(g.index.array)].map((x) => Buffer.from(x.buffer).toString('base64'))))
    console.log(nombre, a.position.count, 'puntos', Date.now() - antes, 'ms')
  }
  process.exit()
}
for (const t of cual ? [cual] : Object.keys(taller))
  await new Promise((si, no) => fork(process.argv[1], [t, 'hacer']).on('exit', (c) => (c ? no(new Error(t)) : si())))

await Promise.all([MeshoptEncoder.ready, MeshoptSimplifier.ready])
for (const [nombreGlb, cabe] of Object.entries(ARCHIVOS)) {
  const doc = new Document()
  const buf = doc.createBuffer()
  const escena = doc.createScene()
  for (const archivo of readdirSync(mesa).filter((a) => a.endsWith('.json'))) {
    const nombre = archivo.split('.')[1]
    if (!cabe(nombre)) continue
    const [p, n, uv, color, idx] = JSON.parse(readFileSync(`${mesa}/${archivo}`, 'utf8')).map((x) => new Uint8Array(Buffer.from(x, 'base64')).buffer)
    const dato = (a, tipo) => doc.createAccessor().setType(tipo).setArray(a).setBuffer(buf)
    const prim = doc
      .createPrimitive()
      .setAttribute('POSITION', dato(new Float32Array(p), 'VEC3'))
      .setAttribute('NORMAL', dato(new Float32Array(n), 'VEC3'))
      .setAttribute('TEXCOORD_0', dato(new Float32Array(uv), 'VEC2'))
      .setIndices(dato(new Uint32Array(idx), 'SCALAR'))
    if (color.byteLength) {
      const c8 = Uint8Array.from(new Float32Array(color), (v) => Math.round(Math.min(1, v) * 255))
      prim.setAttribute('COLOR_0', dato(c8, 'VEC3').setNormalized(true))
    }
    escena.addChild(doc.createNode(nombre).setMesh(doc.createMesh(nombre).addPrimitive(prim)))
  }
  for (const m of doc.getRoot().listMeshes()) {
    const [ratio, error] = RATIO[m.getName()] ?? []
    if (!ratio) continue
    const [p] = m.listPrimitives()
    weldPrimitive(p)
    simplifyPrimitive(p, { simplifier: MeshoptSimplifier, ratio, error })
  }
  await doc.transform(
    weld(),
    dedup(),
    prune(),
    reorder({ encoder: MeshoptEncoder }),
    quantize({ quantizePosition: 13, quantizeNormal: 8, quantizeTexcoord: 8 }),
  )
  doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.FILTER })
  const io = new NodeIO().registerExtensions([EXTMeshoptCompression, KHRMeshQuantization]).registerDependencies({ 'meshopt.encoder': MeshoptEncoder })
  const glb = await io.writeBinary(doc)
  writeFileSync(`${nombreGlb === 'nuevos' ? mesa : 'public/portada3d'}/${nombreGlb}.glb`, glb)
  for (const m of doc.getRoot().listMeshes()) console.log(m.getName(), m.listPrimitives()[0].getIndices().getCount() / 3, 'triángulos')
  console.log(nombreGlb, Math.round(glb.length / 1024), 'KB')
}
