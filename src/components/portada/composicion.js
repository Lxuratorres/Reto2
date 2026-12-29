// Dónde va cada cosa en la escena de la portada. Lo usan el 3D y la página:
// así los botones caen justo encima de cada actor sin cargar three.js.
export const DIST = 24
export const ALTO = 0.2
// Mitad del encuadre en unidades de la escena
export const MEDIO = [3.42, 2.72]

// Recorrido del material: una vuelta alrededor del planeta que pasa por los tres actores
export const VUELTA = { centro: [0, -0.52, 0], rx: 2.92, ry: 1.72, rz: 1.35 }
export const ANGULOS = [90, 217, 323]
export const enVuelta = (grados, fuera = 1) => {
  const a = (grados * Math.PI) / 180
  const { centro, rx, ry, rz } = VUELTA
  return [centro[0] + Math.cos(a) * rx * fuera, centro[1] + Math.sin(a) * ry * fuera, centro[2] - Math.sin(a) * rz * fuera]
}
export const ACTORES = ANGULOS.map((a) => enVuelta(a))
export const ESCALA = 0.98
export const PLANETA = { pos: [0, -0.36, 0], radio: 1.3 }

// De un punto de la escena a su lugar en el marco, en porcentaje
export function proyectar([x, y, z]) {
  const [s, c] = [Math.sin(ALTO), Math.cos(ALTO)]
  const k = DIST / (DIST - (y * s + z * c))
  return [50 + (50 * x * k) / MEDIO[0], 50 - (50 * (y * c - z * s) * k) / MEDIO[1]]
}

// El viaje de un residuo empieza al terminar la entrada y se repite con el siguiente material. [segundo en que empieza, actor que se enciende]
export const VIAJE = [
  [0.4, 0],
  [3.2, 1],
  [7.6, 2],
  [12, 0],
]
export const FIN_VIAJE = 16.6
// Segundos de descanso entre un viaje y el siguiente
export const DESCANSO = 5
