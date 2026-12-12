// Prepara una foto antes de subirla: la achica a máximo 1600 px y la pasa a JPEG.
// Una foto de celular de 4-8 MB queda en unos 300 KB, así sube rápido aunque la señal sea mala.
// Si el navegador no puede abrirla (p. ej. HEIC de iPhone en Chrome), se envía tal cual
// y el backend la recibe igual.

const LADO_MAXIMO = 1600
const EXTENSIONES = /\.(jpe?g|png|webp|heic|heif|avif|gif)$/i

// Algunos celulares no dicen el tipo del archivo; se mira también el nombre
export const esFoto = (file) => file.type.startsWith('image/') || (!file.type && EXTENSIONES.test(file.name))

function abrir(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file)
    const img = new Image()
    img.onload = () => resolve({ img, url })
    img.onerror = () => {
      URL.revokeObjectURL(url)
      reject(new Error('no se pudo abrir'))
    }
    img.src = url
  })
}

// Devuelve { file, preview }: preview es '' si el navegador no puede mostrarla
export async function prepararFoto(file) {
  try {
    const { img, url } = await abrir(file)
    URL.revokeObjectURL(url)
    const escala = Math.min(1, LADO_MAXIMO / Math.max(img.naturalWidth, img.naturalHeight))
    const canvas = document.createElement('canvas')
    canvas.width = Math.round(img.naturalWidth * escala)
    canvas.height = Math.round(img.naturalHeight * escala)
    canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height)
    const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.82))
    if (!blob) throw new Error('sin blob')
    const lista = new File([blob], 'foto.jpg', { type: 'image/jpeg' })
    return { file: lista, preview: URL.createObjectURL(lista) }
  } catch {
    return { file, preview: '' }
  }
}
