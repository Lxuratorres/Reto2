// Comparte la página por un enlace público temporal: npm run compartir
// Sirve solo la versión compilada (dist), nunca el código. Se cierra con Ctrl + C.
import { spawn } from 'node:child_process'
import { build, preview } from 'vite'

const puerto = 4173
process.env.VITE_API_URL ||= 'https://heroica-verde-api-grlt.onrender.com'
await build({ logLevel: 'warn' })
await preview({ preview: { port: puerto, strictPort: true, host: '127.0.0.1', allowedHosts: true } })
console.log(`Versión final en http://localhost:${puerto}`)

let anterior = ''
function tunel() {
  // Sin cuenta y sin enviar las llaves SSH de este computador
  const ssh = spawn('ssh', [
    '-T', '-o', 'StrictHostKeyChecking=accept-new', '-o', 'PubkeyAuthentication=no', '-o', 'ServerAliveInterval=30',
    '-o', 'ExitOnForwardFailure=yes', '-R', `80:127.0.0.1:${puerto}`, 'serveo.net',
  ], { stdio: ['ignore', 'pipe', 'pipe'] })
  const leer = (d) => {
    const enlace = String(d).match(/https:\/\/[a-z0-9.-]+\.serveousercontent\.com/)?.[0]
    if (enlace && enlace !== anterior) console.log(`\nENLACE PÚBLICO: ${(anterior = enlace)}\n`)
  }
  ssh.stdout.on('data', leer)
  ssh.stderr.on('data', leer)
  ssh.on('error', (e) => console.log('No se pudo abrir ssh:', e.message))
  process.once('exit', () => ssh.kill())
  ssh.on('close', (c) => {
    console.log(`El túnel se cerró (${c}). Se abre otro en 5 segundos: el enlace puede cambiar.`)
    setTimeout(tunel, 5000)
  })
}
tunel()
