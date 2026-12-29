// Reduce los modelos de la portada: menos triángulos donde no se nota, y una versión «ligera»
// para celulares sencillos o internet lento.
// Uso, después de crear.mjs: node scripts/portada3d/aligerar.mjs
import { copyFileSync, existsSync, mkdirSync, statSync } from 'node:fs'
import { NodeIO } from '@gltf-transform/core'
import { EXTMeshoptCompression, KHRMeshQuantization } from '@gltf-transform/extensions'
import { dequantize, prune, quantize, reorder, weld } from '@gltf-transform/functions'
import { MeshoptDecoder, MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer'

await Promise.all([MeshoptDecoder.ready, MeshoptEncoder.ready, MeshoptSimplifier.ready])
const io = new NodeIO()
  .registerExtensions([EXTMeshoptCompression, KHRMeshQuantization])
  .registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder })
const mesa = 'node_modules/.cache/portada3d-completos'
mkdirSync(mesa, { recursive: true })

for (const nombre of ['ecosistema', 'playa']) {
  const publico = `public/portada3d/${nombre}.glb`
  const completo = `${mesa}/${nombre}.glb`
  // El original se guarda aparte: siempre se parte de él, nunca de uno ya reducido
  if (!existsSync(completo) || process.argv.includes('--nuevo')) copyFileSync(publico, completo)
  for (const [salida, ratio, error] of [[publico, 0.5, 0.0012], [publico.replace('.glb', '-ligero.glb'), 0.32, 0.0025]]) {
    const doc = await io.read(completo)
    await doc.transform(dequantize(), weld())
    let total = 0
    for (const m of doc.getRoot().listMeshes()) {
      const [p] = m.listPrimitives()
      const pos = p.getAttribute('POSITION').getArray()
      const col = p.getAttribute('COLOR_0')
      const uv = p.getAttribute('TEXCOORD_0').getArray()
      const n = p.getAttribute('NORMAL').getArray()
      const cuantos = pos.length / 3
      // Color, sombra horneada y brillo pesan al decidir qué se puede quitar
      const extra = new Float32Array(cuantos * 8)
      const c = [0, 0, 0]
      for (let i = 0; i < cuantos; i++) {
        col?.getElement(i, c)
        extra.set([n[i * 3], n[i * 3 + 1], n[i * 3 + 2], c[0], c[1], c[2], uv[i * 2], uv[i * 2 + 1]], i * 8)
      }
      const idx = new Uint32Array(p.getIndices().getArray())
      const meta = Math.max(150, Math.floor((idx.length / 3) * ratio)) * 3
      const [nuevo] = MeshoptSimplifier.simplifyWithAttributes(
        idx, new Float32Array(pos), 3, extra, 8, [0.4, 0.4, 0.4, 1, 1, 1, 0.5, 0.5], null, Math.min(idx.length, meta), error * 6, salida === publico ? ['Prune'] : [],
      )
      p.getIndices().setArray(nuevo)
      total += nuevo.length / 3
    }
    await doc.transform(prune(), weld(), reorder({ encoder: MeshoptEncoder }), quantize({ quantizePosition: 13, quantizeNormal: 8, quantizeTexcoord: 8 }))
    doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.FILTER })
    await io.write(salida, doc)
    console.log(salida, Math.round(total), 'triángulos', Math.round(statSync(salida).size / 1024), 'KB')
  }
}
