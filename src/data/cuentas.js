// Pantalla a la que llega cada rol al entrar
export const startPages = {
  admin: 'admin/resumen',
  acopio: 'acopio/inicio',
  empresa: 'empresa/resumen',
  transformadora: 'transformadora/resumen',
  alcaldia: 'alcaldia/resumen',
  comunidad: 'comunidad/reportar',
}

// Cuentas de demostración: las únicas que pueden iniciar sesión.
// Están a la vista en el código, así que no protegen nada. El servidor debe reemplazarlas.
const accounts = [
  { email: 'admin@heroicaverde.com', password: 'heroica123', role: 'admin' },
  { email: 'acopio@heroicaverde.com', password: 'heroica123', role: 'acopio' },
  { email: 'empresa@heroicaverde.com', password: 'heroica123', role: 'empresa' },
  { email: 'transformadora@heroicaverde.com', password: 'heroica123', role: 'transformadora' },
  { email: 'alcaldia@heroicaverde.com', password: 'heroica123', role: 'alcaldia' },
  { email: 'comunidad@heroicaverde.com', password: 'heroica123', role: 'comunidad' },
]

export const findAccount = (user) => accounts.find((a) => a.email === user.toLowerCase())
