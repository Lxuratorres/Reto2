// Cuentas de prueba: viven solo en este navegador (localStorage).
// Para usar un servidor real basta con reescribir estas cuatro funciones;
// las pantallas no cambian.

const CUENTAS = 'heroica-verde:cuentas'
const SESION = 'heroica-verde:sesion'

export const roles = [
  { id: 'reciclador', label: 'Reciclador' },
  { id: 'comunidad', label: 'Comunidad' },
  { id: 'empresa', label: 'Empresa' },
]

const leer = () => JSON.parse(localStorage.getItem(CUENTAS) ?? '{}')
const limpiar = (correo) => correo.trim().toLowerCase()
const publico = ({ nombre, correo, rol }) => ({ nombre, correo, rol })
const aTexto = (bytes) => btoa(String.fromCharCode(...bytes))

// La contraseña nunca se guarda: solo una huella que no se puede revertir
async function huella(clave, sal) {
  const base = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(clave),
    'PBKDF2',
    false,
    ['deriveBits'],
  )
  const bits = await crypto.subtle.deriveBits(
    {
      name: 'PBKDF2',
      hash: 'SHA-256',
      salt: Uint8Array.from(atob(sal), (c) => c.charCodeAt(0)),
      iterations: 200000,
    },
    base,
    256,
  )
  return aTexto(new Uint8Array(bits))
}

export function usuarioActual() {
  try {
    const cuenta = leer()[localStorage.getItem(SESION)]
    return cuenta ? publico(cuenta) : null
  } catch {
    return null
  }
}

// Devuelven { usuario } o { error: { campo, texto } }
export async function registrar({ nombre, correo, clave, rol }) {
  const id = limpiar(correo)
  if (Object.hasOwn(leer(), id)) {
    return { error: { campo: 'correo', texto: 'Ya hay una cuenta con este correo. Inicia sesión.' } }
  }
  const sal = aTexto(crypto.getRandomValues(new Uint8Array(16)))
  const cuenta = { nombre: nombre.trim(), correo: id, rol, sal, huella: await huella(clave, sal) }
  localStorage.setItem(CUENTAS, JSON.stringify({ ...leer(), [id]: cuenta }))
  localStorage.setItem(SESION, id)
  return { usuario: publico(cuenta) }
}

export async function entrar({ correo, clave }) {
  const id = limpiar(correo)
  const cuentas = leer()
  const cuenta = Object.hasOwn(cuentas, id) ? cuentas[id] : null
  if (!cuenta || (await huella(clave, cuenta.sal)) !== cuenta.huella) {
    return { error: { campo: 'clave', texto: 'El correo o la contraseña no coinciden.' } }
  }
  localStorage.setItem(SESION, id)
  return { usuario: publico(cuenta) }
}

export function salir() {
  localStorage.removeItem(SESION)
}
