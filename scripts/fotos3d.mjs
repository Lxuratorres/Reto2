// Fotografía las escenas 3D tal como salen en la página: son lo que se ve mientras cargan
// y lo que queda si la red o el equipo no alcanzan.
// Uso: con «npm run dev» encendido, node scripts/fotos3d.mjs [plasticos] [actores] [mapa]
import { writeFileSync } from 'node:fs'
import { abrirNavegador } from './portada3d/navegador.mjs'

const url = process.env.URL_LOCAL || 'http://localhost:5173'
const cuales = process.argv.length > 2 ? process.argv.slice(2) : ['plasticos', 'actores', 'mapa']
const nav = await abrirNavegador()

// medio y ancho: los mismos que cada apartado le pasa a Foto3D
const recortar = (p, lienzo, marco, [mx, my], ancho, alto, salida, w) =>
  p.evaluate(({ lienzo, marco, mx, my, ancho, alto, w }) => {
    const c = document.querySelector(lienzo)
    const [a, b] = [c.getBoundingClientRect(), document.querySelector(marco).getBoundingClientRect()]
    const px = Math.min(b.width / 2 / mx, b.height / 2 / my)
    const k = c.width / a.width
    const f = Object.assign(document.createElement('canvas'), { width: w, height: Math.round((w * alto) / ancho) })
    const x = f.getContext('2d')
    x.imageSmoothingQuality = 'high'
    x.drawImage(c, (b.x + b.width / 2 - ancho * px - a.x) * k, (b.y + b.height / 2 - alto * px - a.y) * k, 2 * ancho * px * k, 2 * alto * px * k, 0, 0, f.width, f.height)
    return f.toDataURL('image/webp', 0.8).split(',')[1]
  }, { lienzo, marco, mx, my, ancho, alto, w }).then((b) => {
    writeFileSync(`public/${salida}.webp`, Buffer.from(b, 'base64'))
    console.log(salida, Math.round(b.length * 0.00073), 'KB')
  })

async function abrir(ancla) {
  const p = await nav.newPage({ viewport: { width: 1920, height: 1000 }, deviceScaleFactor: 1.5, reducedMotion: 'reduce' })
  await p.addInitScript(() => {
    Object.defineProperty(navigator, 'hardwareConcurrency', { get: () => 16 })
    Object.defineProperty(navigator, 'deviceMemory', { get: () => 16 })
    const antes = HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext = function (t, o) {
      return antes.call(this, t, /webgl/.test(t) ? { ...o, preserveDrawingBuffer: true } : o)
    }
  })
  await p.goto(`${url}/`)
  await p.evaluate((a) => document.querySelector(`a[href="#${a}"]`).click(), ancla)
  return p
}

if (cuales.includes('plasticos')) {
  const p = await abrir('plasticos')
  await p.waitForSelector('.pla--lista', { timeout: 40000 })
  await p.waitForTimeout(2500)
  for (const [i, animo] of [[0, 'mal'], [1, 'bien']]) {
    await p.locator('.pla-clima button').nth(i).click()
    // El 1 va al final: recién abierta la página, la escena aún no se ha dibujado
    for (const k of [2, 3, 4, 5, 6, 7, 1]) {
      await p.locator('.pla-minis button').nth(k - 1).click()
      await p.waitForTimeout(700)
      await recortar(p, '.pla-cielo canvas', '.pla-marco', [1.95, 1.5], 3.2, 1.85, `plasticos/foto-${k}-${animo}`, 1100)
    }
  }
  await p.close()
}
if (cuales.includes('actores')) {
  const p = await abrir('actores')
  await p.waitForSelector('.act--lista', { timeout: 40000 })
  for (let k = 0; k < 4; k++) {
    await p.locator('.act-pasos button').nth(k).click()
    await p.waitForTimeout(900)
    await recortar(p, '.act-cielo canvas', '.act-marco', [2.72, 1.5], 3.4, 1.8, `portada3d/actor-${k}`, 1100)
  }
  await p.close()
}
if (cuales.includes('mapa')) {
  const p = await abrir('mapa')
  await p.waitForSelector('.mon-marco .foto3d--oculta', { state: 'attached', timeout: 40000 })
  await p.waitForTimeout(3500)
  await recortar(p, '.mon-cielo canvas', '.mon-marco', [1.14, 1.16], 1.36, 1.36, 'monitor/globo', 900)
  await p.close()
}
await nav.close()
