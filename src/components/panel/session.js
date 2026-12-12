// Sesión de demostración: solo recuerda, en esta pestaña, que se llenó el login.
// No protege nada. Cambiar por la sesión real cuando exista el servidor.
const key = 'heroica-demo'

// role: 'comunidad', 'empresa', 'transformadora', 'alcaldia', 'acopio' o 'admin', igual que el comienzo del enlace de cada vista
export const startSession = (role, name = '') => sessionStorage.setItem(key, JSON.stringify({ role, name }))
export const getSession = () => JSON.parse(sessionStorage.getItem(key))
export const endSession = () => sessionStorage.removeItem(key)
