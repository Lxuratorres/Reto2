// Dónde flota cada objeto. «medio» es la mitad del encuadre en unidades de la escena
export const FONDO = '#c5dbbe'
export const ORDEN = ['pvc', 'pead', 'pet', 'bolsa']

const pvc = {
  escala: 0.86,
  centro: [0, 0, 0],
  piezas: [
    ['pvc-tubo', [-0.1, -0.12, 0.25], [28, 0, -56]],
    ['pvc-union', [1.12, 0.72, -0.32], [28, 0, -56]],
    ['pvc-codo90', [-0.82, 1.02, -0.3], [8, 38, 0]],
    ['pvc-te', [1.2, -0.62, 0.1], [22, -34, 14]],
    ['pvc-codo45', [-1.15, -1.02, 0.1], [14, 30, -12]],
  ],
}
const pead = { escala: 0.98, centro: [0, 1.3, 0], piezas: [['pead-cuerpo', [0, 0, 0], [0, 0, 0]], ['pead-tapa', [0, 0, 0], [0, 0, 0]]] }
const pet = { escala: 1.2, centro: [0, 1.2, 0], piezas: [['pet-cuerpo', [0, 0, 0], [0, 0, 0]], ['pet-tapa', [0, 0, 0], [0, 0, 0]]] }
const bolsa = { escala: 1.02, centro: [0, 1.05, 0], piezas: [['bolsa-pelicula', [0, 0, 0], [0, 0, 0]]] }

export const ARREGLOS = {
  ancha: {
    medio: [4.3, 2.05],
    suelo: -2.15,
    objetos: {
      pvc: { ...pvc, pos: [-2.75, 0.1, -0.2], giro: [0, 0, 0] },
      pead: { ...pead, pos: [-0.12, -0.12, 0.2], giro: [4, 30, 3] },
      pet: { ...pet, pos: [1.38, 0.1, 0.5], giro: [6, 12, -9] },
      bolsa: { ...bolsa, pos: [3.15, 0, -0.1], giro: [0, -20, 4] },
    },
  },
  alta: {
    medio: [2.9, 2.6],
    suelo: -2.75,
    objetos: {
      pvc: { ...pvc, escala: 0.63, pos: [-1.35, 1.5, -0.2], giro: [0, 0, 0] },
      pead: { ...pead, escala: 0.8, pos: [1.4, 1.46, 0], giro: [4, 30, 3] },
      pet: { ...pet, escala: 0.87, pos: [-1.35, -1.1, 0.2], giro: [6, 12, -9] },
      bolsa: { ...bolsa, escala: 0.76, pos: [1.4, -1.12, 0], giro: [0, -20, 4] },
    },
  },
}
