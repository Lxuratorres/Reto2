import { kilos } from '../../data/formato'
import { BarList, Kpi } from '../panel/Piezas'

export default function Empresas({ data }) {
  const { companyList, benefits } = data
  const given = benefits.reduce((sum, [, n]) => sum + n, 0)

  return (
    <>
      <div className="com-kpis alc-kpis">
        <Kpi value={data.companies} name="empresas vinculadas" detail="hoteles, comercios y transformadoras" />
        <Kpi value={given} name="beneficios entregados" detail="a recicladores" />
        <Kpi value={data.goals} name="metas cumplidas" detail="por los grupos de recicladores" />
      </div>

      <div className="ges-columns ges-columns--table">
        <section className="com-card ges-table-card">
          <h2>Empresas vinculadas</h2>
          <table className="ges-table">
            <thead>
              <tr>
                <th scope="col">Empresa</th>
                <th scope="col">Zona</th>
                <th scope="col">Aporte</th>
                <th scope="col">Kilos</th>
              </tr>
            </thead>
            <tbody>
              {companyList.map((c) => (
                <tr key={c.name}>
                  <th scope="row">
                    {c.name}
                    <small>{c.type}</small>
                  </th>
                  <td data-label="Zona">{c.zone}</td>
                  <td data-label="Aporte">{c.role}</td>
                  <td data-label="Kilos">{kilos(c.kg)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="com-help">
            La lista de ejemplo muestra {companyList.length} de las {data.companies} empresas.
          </p>
        </section>

        <section className="com-card">
          <h2>Beneficios entregados</h2>
          <BarList items={benefits} />
        </section>
      </div>
      <p className="com-note">Cifras de ejemplo</p>
    </>
  )
}
