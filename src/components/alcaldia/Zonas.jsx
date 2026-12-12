import { pointsOf } from '../../data/alcaldia'
import { levels } from '../../data/comunidad'
import { kilos } from '../../data/formato'
import { LevelDot } from '../panel/Piezas'
import ZoneMap from '../panel/ZoneMap'
import ZoneTable from '../panel/ZoneTable'

export default function Zonas({ data }) {
  const base = data.zones.reduce((sum, z) => sum + z.base, 0)
  const now = data.zones.reduce((sum, z) => sum + z.now, 0)

  return (
    <div className="ges-columns alc-zones">
      <section className="com-card ges-table-card">
        <h2>Seguimiento por zona</h2>
        <ZoneTable zones={data.zones} />
        <p className="alc-total">
          <strong>{base ? Math.round((1 - now / base) * 100) : 0} % menos basura</strong>
          Entre todas las zonas quedan {kilos(now)} de los {kilos(base)} que había.
        </p>
      </section>

      <section className="com-card alc-map">
        <h2>Nivel de cada zona</h2>
        <ZoneMap zone="Cartagena" points={pointsOf(data.zones)} />
        <ul className="alc-levels">
          {levels.map((l) => (
            <li key={l.id}>
              <LevelDot level={l.id} />
              {l.label}
            </li>
          ))}
        </ul>
        <p className="com-note">Mapa ilustrativo, con ubicaciones aproximadas</p>
      </section>
    </div>
  )
}
