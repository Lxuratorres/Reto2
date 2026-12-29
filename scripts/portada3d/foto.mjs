// Foto fija de la portada: se ve mientras carga el 3D y cuando no hay WebGL.
// Con «npm run dev» encendido: node scripts/portada3d/foto.mjs
import { writeFileSync } from 'node:fs'
import { chromium } from 'playwright'

const url = process.env.URL_LOCAL || 'http://localhost:5173'
const nav = await chromium.launch({ channel: 'msedge', args: ['--enable-gpu', '--ignore-gpu-blocklist', '--use-angle=d3d11'] })
for (const [arreglo, mx, my, px] of [['ancha', 4.3, 2.05, 160], ['alta', 2.9, 2.6, 180]]) {
  const [w, h] = [Math.round(mx * 2.4 * px), Math.round(my * 2.4 * px)]
  const p = await nav.newPage({ viewport: { width: w, height: h } })
  await p.goto(`${url}/#login`)
  await p.evaluate(async ([w, h, px, arreglo]) => {
    const { crearEstudio } = await import('/src/components/portada/estudio.js')
    document.body.innerHTML = '<canvas id="c" style="position:fixed;inset:0;width:100vw;height:100vh"></canvas>'
    const e = await crearEstudio(document.getElementById('c'))
    await e.preparar()
    await e.medir({ w, h, cx: w / 2, cy: h / 2, px, dpr: 1, arreglo, muestras: 96 })
  }, [w, h, px, arreglo])
  await p.waitForTimeout(200)
  const png = (await p.screenshot()).toString('base64')
  const webp = await p.evaluate(async (b) => {
    const im = await createImageBitmap(await (await fetch(`data:image/png;base64,${b}`)).blob())
    const c = Object.assign(document.createElement('canvas'), { width: im.width, height: im.height })
    c.getContext('2d').drawImage(im, 0, 0)
    return c.toDataURL('image/webp', 0.84).split(',')[1]
  }, png)
  writeFileSync(`public/portada3d/${arreglo}.webp`, Buffer.from(webp, 'base64'))
  console.log(arreglo, w, h, Math.round(webp.length * 0.00073), 'KB')
  await p.close()
}
await nav.close()
