// Genera códigos QR sin librerías: versión 1 (21×21), corrección M, hasta 20 caracteres
// de letras mayúsculas, números y guiones. Alcanza para los códigos de carnets y sacos.

const alphabet = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ $%*+-./:'
const size = 21
const dataBytes = 16
const eccBytes = 10
// Formato para corrección M con la máscara 0, ya codificado
const format = 0b101010000010010

// Multiplicación en GF(256), la aritmética de la corrección de errores
function multiply(a, b) {
  let result = 0
  for (let i = 7; i >= 0; i--) {
    result = (result << 1) ^ ((result >>> 7) * 0x11d)
    result ^= ((b >>> i) & 1) * a
  }
  return result
}

function correction(data) {
  const divisor = Array(eccBytes).fill(0)
  divisor[eccBytes - 1] = 1
  let root = 1
  for (let i = 0; i < eccBytes; i++) {
    for (let j = 0; j < eccBytes; j++) {
      divisor[j] = multiply(divisor[j], root) ^ (divisor[j + 1] ?? 0)
    }
    root = multiply(root, 2)
  }
  const rest = Array(eccBytes).fill(0)
  for (const byte of data) {
    const factor = byte ^ rest.shift()
    rest.push(0)
    divisor.forEach((d, i) => (rest[i] ^= multiply(d, factor)))
  }
  return rest
}

function encode(text) {
  const values = [...text].map((c) => alphabet.indexOf(c))
  if (!text || text.length > 20 || values.includes(-1)) throw new Error(`No cabe en el QR: ${text}`)
  const binary = (n, length) => n.toString(2).padStart(length, '0')
  let bits = '0010' + binary(text.length, 9)
  for (let i = 0; i < values.length; i += 2) {
    bits += i + 1 < values.length ? binary(values[i] * 45 + values[i + 1], 11) : binary(values[i], 6)
  }
  bits += '0'.repeat(Math.min(4, dataBytes * 8 - bits.length))
  bits = bits.padEnd(Math.ceil(bits.length / 8) * 8, '0')
  const bytes = bits.match(/.{8}/g).map((b) => parseInt(b, 2))
  for (let pad = 0xec; bytes.length < dataBytes; pad ^= 0xec ^ 0x11) bytes.push(pad)
  return [...bytes, ...correction(bytes)]
}

// Dibujo del QR como trazo de SVG, para un viewBox de "-4 -4 29 29"
export function qrPath(text) {
  const grid = Array.from({ length: size }, () => Array(size).fill(null))
  const set = (x, y, dark) => {
    if (x >= 0 && y >= 0 && x < size && y < size) grid[y][x] = Boolean(dark)
  }

  for (let i = 0; i < size; i++) {
    set(6, i, i % 2 === 0)
    set(i, 6, i % 2 === 0)
  }
  for (const [cx, cy] of [[3, 3], [size - 4, 3], [3, size - 4]]) {
    for (let dy = -4; dy <= 4; dy++) {
      for (let dx = -4; dx <= 4; dx++) {
        const ring = Math.max(Math.abs(dx), Math.abs(dy))
        set(cx + dx, cy + dy, ring !== 2 && ring !== 4)
      }
    }
  }

  const bit = (i) => (format >>> i) & 1
  for (let i = 0; i <= 5; i++) set(8, i, bit(i))
  set(8, 7, bit(6))
  set(8, 8, bit(7))
  set(7, 8, bit(8))
  for (let i = 9; i < 15; i++) set(14 - i, 8, bit(i))
  for (let i = 0; i < 8; i++) set(size - 1 - i, 8, bit(i))
  for (let i = 8; i < 15; i++) set(8, size - 15 + i, bit(i))
  set(8, size - 8, true)

  // Los datos van en zigzag, de a dos columnas, de derecha a izquierda
  const bytes = encode(text)
  let n = 0
  for (let right = size - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5
    for (let step = 0; step < size; step++) {
      for (const x of [right, right - 1]) {
        const y = ((right + 1) & 2) === 0 ? size - 1 - step : step
        if (grid[y][x] !== null) continue
        const dark = (bytes[n >>> 3] >>> (7 - (n & 7))) & 1
        grid[y][x] = Boolean(dark ^ ((x + y) % 2 === 0))
        n++
      }
    }
  }

  return grid
    .flatMap((row, y) => row.map((dark, x) => (dark ? `M${x} ${y}h1v1h-1z` : '')))
    .join('')
}
