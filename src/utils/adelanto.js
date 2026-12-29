import { ahorraDatos, desocupado, ligero, pausa, redLenta, version } from './equipo'

// Mientras se mira la portada se va trayendo lo de las pantallas siguientes, de a una y sin estorbar
let hecho = false
export async function adelantar() {
  if (hecho || ahorraDatos()) return
  hecho = true
  const traer = (url) => fetch(url, { priority: 'low' }).then((r) => r.blob())
  try {
    await pausa(600)
    // Las fotos pesan poco: aun con mala red, cada pantalla abre con algo que ver
    for (const f of ['plasticos/foto-1-mal', 'portada3d/actor-0', 'monitor/globo']) await traer(`/${f}.webp`)
    if (redLenta()) return
    await desocupado()
    await Promise.all([import('../components/plasticos/Escena'), traer('/plasticos/luz-movil.hdr')])
    await desocupado()
    await Promise.all([import('../components/escenas/cadena'), traer(`/portada3d/playa${version()}.glb`)])
    await desocupado()
    await Promise.all([import('../components/monitor/globo'), traer('/monitor/mundo.json'), traer(`/monitor/tierra${ligero ? '-movil' : ''}.webp`)])
  } catch {
    // Solo era un adelanto: cada pantalla vuelve a pedir lo suyo
  }
}
