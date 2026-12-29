// Capturas de «Conoce tu plástico» en tres tamaños y en los dos estados.
// Uso: node scripts/capturas.mjs <carpeta de salida>
import { mkdirSync } from 'node:fs'
import { chromium } from 'playwright'

const salida = process.argv[2] || 'capturas'
const url = process.env.URL_LOCAL || 'http://localhost:5173'
mkdirSync(salida, { recursive: true })
const tamanos = [[1920, 1080, 2], [1366, 768, 1], [390, 844, 2]]
const solo = process.argv[3] && Number(process.argv[3])
const nav = await chromium.launch({ channel: 'msedge', args: ['--enable-gpu', '--ignore-gpu-blocklist', '--use-angle=d3d11'] })
for (const [width, height, deviceScaleFactor] of tamanos.filter(([w]) => !solo || w === solo)) {
  const ctx = await nav.newContext({ viewport: { width, height }, deviceScaleFactor, hasTouch: width < 500, isMobile: width < 500 })
  const pag = await ctx.newPage()
  pag.on('console', (m) => ['error', 'warning'].includes(m.type()) && console.log(width, m.type(), m.text().slice(0, 300)))
  pag.on('pageerror', (e) => console.log(width, 'fallo', e.message))
  await pag.goto(`${url}/#plasticos`)
  await pag.waitForSelector('.pla--lista', { timeout: 25000 }).catch(() => console.log(width, 'la escena no cargó'))
  for (const [estado, n] of [['sin', 0], ['con', 1]]) {
    await pag.locator('.pla-clima button').nth(n).click()
    await pag.waitForTimeout(3200)
    await pag.screenshot({ path: `${salida}/${width}-${estado}.png` })
  }
  console.log(width, await pag.locator('.pla-cielo canvas').evaluate((c) => ({ canvas: [c.width, c.height], css: [c.clientWidth, c.clientHeight], ...c.dataset })))
  await ctx.close()
}
await nav.close()
