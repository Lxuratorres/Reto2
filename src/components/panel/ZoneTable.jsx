import { LevelDot } from './Piezas'

// Zonas con su nivel y cuánta basura se ha quitado. reports agrega los reportes de la semana
export default function ZoneTable({ zones, reports }) {
  return (
    <table className="ges-table">
      <thead>
        <tr>
          <th scope="col">Zona</th>
          <th scope="col">Nivel</th>
          <th scope="col">Antes</th>
          <th scope="col">Ahora</th>
          <th scope="col">Reducción</th>
          {reports && <th scope="col">Reportes, 7 días</th>}
        </tr>
      </thead>
      <tbody>
        {zones.map((z) => {
          const less = z.base ? Math.round((1 - z.now / z.base) * 100) : null
          return (
            <tr key={z.name}>
              <th scope="row">
                {z.name}
                <small>{z.type}</small>
              </th>
              <td data-label="Nivel">
                {z.level ? (
                  <>
                    <LevelDot level={z.level} />
                    <span className="visually-hidden">Nivel {z.level}</span>
                  </>
                ) : (
                  'Sin nivel'
                )}
              </td>
              <td data-label="Antes">{z.base} kg</td>
              <td data-label="Ahora">{z.now} kg</td>
              <td data-label="Reducción">
                {less === null ? (
                  'Sin medir'
                ) : (
                  <span className="ges-less">
                    <i aria-hidden="true">
                      <b style={{ width: `${less}%` }} />
                    </i>
                    {less} %
                  </span>
                )}
              </td>
              {reports && (
                <td data-label="Reportes, 7 días">
                  {z.week || <span className="com-status com-status--recoleccion">Ninguno</span>}
                </td>
              )}
            </tr>
          )
        })}
      </tbody>
    </table>
  )
}
