// Prepara una foto antes de subirla: la achica a máximo 1280 px y la pasa a JPEG liviano.
// Una foto de celular de 4-12 MB queda en unos 150-300 KB, así sube rápido aunque la señal sea mala.
// Si el navegador no puede abrirla (p. ej. HEIC en Chrome), se envía tal cual y el backend la recibe igual.

const LADO_MAXIMO = 1280
const CALIDAD = 0.72
const YA_LIVIANA = 400 * 1024 // un JPEG de menos de 400 KB se sube sin tocar
const EXTENSIONES = /\.(jpe?g|png|webp|heic|heif|avif|gif)$/i

// Algunos celulares no dicen el tipo del archivo; se mira también el nombre
export const esFoto = (file) => file.type.startsWith('image/') || (!file.type && EXTENSIONES.test(file.name))

// createImageBitmap decodifica y achica en un solo paso (rápido y con poca memoria)
async function decodificar(file) {
  if ('createImageBitmap' in window) {
    try {
      const original = await createImageBitmap(file)
      const escala = Math.min(1, LADO_MAXIMO / Math.max(original.width, original.height))
      if (escala === 1) return original
      const ancho = Math.round(original.width * escala)
      const alto = Math.round(original.height * escala)
      original.close()
      return await createImageBitmap(file, { resizeWidth: ancho, resizeHeight: alto, resizeQuality: 'medium' })
    } catch {
      // algunos navegadores no aceptan resize: se intenta con <img>
    }
  }
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file)
    const img = new Image()
    img.onload = () => {
      URL.revokeObjectURL(url)
      resolve(img)
    }
    img.onerror = () => {
      URL.revokeObjectURL(url)
      reject(new Error('no se pudo abrir'))
    }
    img.src = url
  })
}

// Devuelve { file, preview }: preview es '' si el navegador no puede mostrarla
export async function prepararFoto(file) {
  if (file.type === 'image/jpeg' && file.size <= YA_LIVIANA) {
    return { file, preview: URL.createObjectURL(file) }
  }
  try {
    const imagen = await decodificar(file)
    const w = imagen.width || imagen.naturalWidth
    const h = imagen.height || imagen.naturalHeight
    const escala = Math.min(1, LADO_MAXIMO / Math.max(w, h))
    const canvas = document.createElement('canvas')
    canvas.width = Math.round(w * escala)
    canvas.height = Math.round(h * escala)
    canvas.getContext('2d').drawImage(imagen, 0, 0, canvas.width, canvas.height)
    imagen.close?.()
    const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', CALIDAD))
    if (!blob) throw new Error('sin blob')
    const lista = new File([blob], 'foto.jpg', { type: 'image/jpeg' })
    return { file: lista, preview: URL.createObjectURL(lista) }
  } catch {
    return { file, preview: '' }
  }
}
