// Fotos fijas de la portada, con fondo transparente: se ven mientras carga el 3D y cuando no hay WebGL.
// Van en dos capas (planeta y actores) para que entren una después de la otra.
// Con «npm run dev» encendido: node scripts/portada3d/foto.mjs
//   Vista de prueba: node scripts/portada3d/foto.mjs prueba.png [actor] [segundo] [segundo del viaje] [material 0-2]
import { writeFileSync } from 'node:fs'
import { MEDIO } from '../../src/components/portada/composicion.js'
import { abrirNavegador } from './navegador.mjs'

const [prueba, sel = -1, t = 0, viaje = -1, material = 0] = process.argv.slice(2)
const url = process.env.URL_LOCAL || 'http://localhost:5173'
const nav = await abrirNavegador()
// La foto abarca 1,2 veces el encuadre
const px = Number(process.env.PX || 190)
const [w, h] = MEDIO.map((m) => Math.round(m * 2.4 * px))
const p = await nav.newPage({ viewport: { width: 1200, height: 800 } })
p.on('console', (m) => ['error', 'warning'].includes(m.type()) && !/ReadPixels|parallel/.test(m.text()) && console.log(m.text().slice(0, 900)))
await p.goto(`${url}/#login`)
const fotos = await p.evaluate(async ({ w, h, px, prueba, sel, t, viaje, material }) => {
  const { crearEstudio } = await import('/src/components/portada/estudio.js')
  const c = document.createElement('canvas')
  const e = await crearEstudio(c)
  await e.preparar()
  const S = prueba ? 1 : 2
  const capas = prueba ? ['todo'] : ['planeta', 'actores']
  return capas.map((capa) => {
    e.foto({ w, h, cx: w / 2, cy: h / 2, px, dpr: S, sel: Number(sel), t: Number(t), viaje: Number(viaje), material: Number(material) }, capa)
    const f = Object.assign(document.createElement('canvas'), { width: w, height: h })
    const x = f.getContext('2d')
    x.imageSmoothingQuality = 'high'
    if (prueba) {
      const g = x.createLinearGradient(0, 0, w, h)
      g.addColorStop(0, '#dcebd0')
      g.addColorStop(1, '#a5c998')
      x.fillStyle = g
      x.fillRect(0, 0, w, h)
    }
    x.drawImage(c, 0, 0, w, h)
    return [capa, f.toDataURL(prueba ? 'image/png' : 'image/webp', 0.84).split(',')[1], JSON.stringify(e.info())]
  })
}, { w, h, px, prueba, sel, t, viaje, material })
for (const [capa, b64, info] of fotos) {
  const archivo = prueba || `public/portada3d/${capa}.webp`
  writeFileSync(archivo, Buffer.from(b64, 'base64'))
  console.log(archivo, w, h, Math.round(b64.length * 0.00073), 'KB', info)
}
await nav.close()
