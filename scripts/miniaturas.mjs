// Genera public/plasticos/1..7.webp desde los modelos 3D.
// Uso: con «npm run dev» encendido, node scripts/miniaturas.mjs
import { writeFileSync } from 'node:fs'
import { chromium } from 'playwright'

const url = process.env.URL_LOCAL || 'http://localhost:5173'
const nav = await chromium.launch({ channel: 'msedge' })
const pag = await nav.newPage()
await pag.goto(url)
const fotos = await pag.evaluate(async () => (await import('/src/components/plasticos/miniaturas.js')).fotografiar())
fotos.forEach((f, i) => writeFileSync(`public/plasticos/${i + 1}.webp`, Buffer.from(f.split(',')[1], 'base64')))
await nav.close()
console.log(`${fotos.length} miniaturas listas`)
