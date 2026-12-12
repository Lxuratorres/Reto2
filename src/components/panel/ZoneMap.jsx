import { illustratedSvg, mapLabels } from '../../data/illustratedMap'
import { levels, zoneCenters } from '../../data/comunidad'
import Icon from './Icon'

const drawing = { __html: illustratedSvg }
// Nombres que caben completos en el encuadre de la zona
const labels = mapLabels.filter((l) => ['Crespo', 'Centro Histórico', 'Manga', 'Ciénaga de la Virgen'].includes(l.text))

// Mapa ilustrado fijo: centrado en una zona con su pin, o con puntos por nivel.
// center: [x, y] para lugares que no están entre las zonas del mapa
export default function ZoneMap({ zone, center = zoneCenters[zone], points }) {
  const [cx, cy] = center ?? [250, 200]
  const view = points ? '62 46 368 270' : `${cx - 65} ${cy - 40} 130 80`
  return (
    <div
      className="com-map"
      role="img"
      aria-label={points ? `Mapa de ${zone} con ${points.length} puntos activos` : `Mapa de ${zone ?? 'Cartagena'}`}
    >
      <svg viewBox={view} aria-hidden="true">
        <g dangerouslySetInnerHTML={drawing} />
        {points &&
          labels.map(({ text, at, water }) => (
            <text key={text} x={at[0]} y={at[1]} className={water ? 'water' : undefined}>
              {text}
            </text>
          ))}
        {points?.map(([x, y, level]) => {
          const { color, ink } = levels[level - 1]
          return (
            <g key={`${x}-${y}`} transform={`translate(${x} ${y})`}>
              <circle r="7.5" fill={color} stroke="#fff" strokeWidth="1.5" />
              <text className="num" fill={ink}>
                {level}
              </text>
            </g>
          )
        })}
      </svg>
      {center && !points && (
        <span className="com-pin">
          <Icon name="pin" size={16} />
        </span>
      )}
    </div>
  )
}
