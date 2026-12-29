// Edge en Windows; en otro equipo: NAVEGADOR=/ruta/a/chrome
import { chromium } from 'playwright'

export const abrirNavegador = () =>
  process.env.NAVEGADOR
    ? chromium.launch({ executablePath: process.env.NAVEGADOR, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
    : chromium.launch({ channel: 'msedge', args: ['--enable-gpu', '--ignore-gpu-blocklist', '--use-angle=d3d11'] })
