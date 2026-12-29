// Hojas desenfocadas que asoman por las esquinas de la portada: public/portada3d/{rama,hoja}.webp
import { writeFileSync } from 'node:fs'
import { abrirNavegador } from './navegador.mjs'

const hoja = (x, y, giro, s, claro, oscuro, id) => `
  <defs><linearGradient id="g${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${claro}"/><stop offset="1" stop-color="${oscuro}"/></linearGradient></defs>
  <g transform="translate(${x} ${y}) rotate(${giro}) scale(${s})">
    <path d="M0 0C40 -78 170 -112 330 -8 190 66 60 62 0 0Z" fill="url(#g${id})"/>
    <path d="M0 0C90 -34 200 -34 330 -8 190 66 60 62 0 0Z" fill="${oscuro}" opacity=".38"/>
    <path d="M-34 14C60 -26 200 -34 318 -9" fill="none" stroke="${claro}" stroke-width="5" opacity=".85"/>
    ${[60, 110, 160, 210, 255].map((k) => `<path d="M${k} ${-22 - k * 0.02}q34 -26 62 -34M${k} ${-20 - k * 0.02}q34 14 56 40" fill="none" stroke="${claro}" stroke-width="2.4" opacity=".5"/>`).join('')}
  </g>`
const dibujos = {
  rama: [640, 520, 7, hoja(60, 480, -78, 1.05, '#7cc04c', '#2f7a2a', 1) + hoja(90, 470, -36, 1.35, '#8ccb55', '#3b8a30', 2) + hoja(70, 500, -4, 1.45, '#6db544', '#28702a', 3)],
  hoja: [460, 330, 5, hoja(50, 250, -27, 1.12, '#8fce58', '#3a8730', 4)],
}
const nav = await abrirNavegador()
const p = await nav.newPage()
for (const [nombre, [w, h, borroso, svg]] of Object.entries(dibujos)) {
  const b64 = await p.evaluate(async ([w, h, borroso, svg]) => {
    const im = new Image()
    im.src = `data:image/svg+xml;utf8,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}">${svg}</svg>`)}`
    await im.decode()
    const c = Object.assign(document.createElement('canvas'), { width: w, height: h })
    const x = c.getContext('2d')
    x.filter = `blur(${borroso}px)`
    x.drawImage(im, 0, 0)
    return c.toDataURL('image/webp', 0.8).split(',')[1]
  }, [w, h, borroso, svg])
  writeFileSync(`public/portada3d/${nombre}.webp`, Buffer.from(b64, 'base64'))
  console.log(nombre, Math.round(b64.length * 0.00073), 'KB')
}
await nav.close()
