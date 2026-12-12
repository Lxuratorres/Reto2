// Sesión real: guarda el token que entrega el backend al iniciar sesión.
// Con "Recordarme" queda en localStorage (sobrevive al cerrar el navegador);
// sin él, en sessionStorage (se borra al cerrar la pestaña).
// El token vence solo: el backend lo rechaza después de `expira_en` segundos.
const key = 'heroica-sesion'

// role: 'comunidad', 'empresa', 'admin', 'acopio', 'transformadora' o 'alcaldia',
// igual que el comienzo del enlace de cada vista
export function startSession({ role, name = '', token, expiresIn, remember = false, mustChangePassword = false }) {
  endSession()
  const session = { role, name, token, expiresAt: Date.now() + expiresIn * 1000, mustChangePassword }
  ;(remember ? localStorage : sessionStorage).setItem(key, JSON.stringify(session))
}

export function getSession() {
  const raw = sessionStorage.getItem(key) ?? localStorage.getItem(key)
  if (!raw) return null
  try {
    const session = JSON.parse(raw)
    if (!session.token || session.expiresAt <= Date.now()) {
      endSession()
      return null
    }
    return session
  } catch {
    endSession()
    return null
  }
}

export const getToken = () => getSession()?.token ?? null

export function endSession() {
  sessionStorage.removeItem(key)
  localStorage.removeItem(key)
  sessionStorage.removeItem('heroica-demo') // sesión de la versión de demostración
}
