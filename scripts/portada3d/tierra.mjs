// Mapa del planeta de la portada: rojo = relieve suave de la costa, verde = continente nítido.
// Uso: node scripts/portada3d/tierra.mjs
import { writeFileSync } from 'node:fs'
import { abrirNavegador } from './navegador.mjs'
import { contornos } from './planeta.mjs'

const nav = await abrirNavegador()
const p = await nav.newPage()
const webp = await p.evaluate((tierra) => {
  const [w, h] = [2048, 1024]
  const pinta = (borroso) => {
    const c = Object.assign(document.createElement('canvas'), { width: w, height: h })
    const x = c.getContext('2d')
    x.filter = `blur(${borroso}px)`
    x.fillStyle = '#fff'
    x.beginPath()
    for (const anillos of tierra) for (const a of anillos) a.forEach(([lon, lat], i) => x[i ? 'lineTo' : 'moveTo'](((lon + 180) / 360) * w, ((90 - lat) / 180) * h))
    x.fill('evenodd')
    return x.getImageData(0, 0, w, h).data
  }
  const [a, b] = [pinta(6), pinta(1.8)]
  const c = Object.assign(document.createElement('canvas'), { width: w, height: h })
  const x = c.getContext('2d')
  const im = x.createImageData(w, h)
  for (let i = 0; i < a.length; i += 4) im.data.set([a[i + 3], b[i + 3], 0, 255], i)
  x.putImageData(im, 0, 0)
  return c.toDataURL('image/webp', 0.8).split(',')[1]
}, contornos())
writeFileSync('public/portada3d/tierra.webp', Buffer.from(webp, 'base64'))
console.log('tierra.webp', Math.round(webp.length * 0.00073), 'KB')
await nav.close()
