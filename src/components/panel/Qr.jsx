import QRCode from 'qrcode'
import { qrPath } from '../admin/qr'

// QR de un código corto (ID-REC-201, CTG-SAC-014): lo leen el panel y los lectores USB
export function QrCodigo({ code }) {
  return (
    <svg viewBox="-4 -4 29 29" role="img" aria-label={`Código QR ${code}`} shapeRendering="crispEdges">
      <path d={qrPath(code)} />
    </svg>
  )
}

// QR de un enlace: lo abre la cámara de cualquier celular
export function QrEnlace({ url, label }) {
  const { size, data } = QRCode.create(url, { errorCorrectionLevel: 'M' }).modules
  let path = ''
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) if (data[y * size + x]) path += `M${x} ${y}h1v1h-1z`
  return (
    <svg viewBox={`-4 -4 ${size + 8} ${size + 8}`} role="img" aria-label={label} shapeRendering="crispEdges">
      <path d={path} />
    </svg>
  )
}

export const enlace = (hash) => `${window.location.origin}${window.location.pathname}#${hash}`

// Etiqueta para imprimir. lines: [[nombre, valor]]
export function Etiqueta({ code, lines = [] }) {
  return (
    <figure className="cen-tag">
      <QrCodigo code={code} />
      <figcaption>
        <b>{code}</b>
        {lines.map(([name, value]) => (
          <span key={name}>
            <small>{name}</small> {value}
          </span>
        ))}
      </figcaption>
    </figure>
  )
}
