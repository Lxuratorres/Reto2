// Fotos de cada maqueta para «Cómo funciona»: public/portada3d/paso-1..4.webp
// Con «npm run dev» encendido: node scripts/portada3d/pasos.mjs
import { writeFileSync } from 'node:fs'
import { abrirNavegador } from './navegador.mjs'

const nav = await abrirNavegador()
const p = await nav.newPage()
await p.goto(`${process.env.URL_LOCAL || 'http://localhost:5173'}/#login`)
const eco = '/portada3d/ecosistema.glb'
const fotos = await p.evaluate(async (lista) => (await import('/scripts/portada3d/pasos-pagina.js')).fotografiar(lista, 620), [
  [eco, 'comunidad'],
  [eco, 'recicladores'],
  [eco, 'empresas'],
  ['/node_modules/.cache/portada3d-ecosistema/nuevos.glb', 'nuevos'],
])
fotos.forEach((b64, i) => {
  writeFileSync(`public/portada3d/paso-${i + 1}.webp`, Buffer.from(b64, 'base64'))
  console.log(`paso-${i + 1}`, Math.round(b64.length * 0.00073), 'KB')
})
await nav.close()
