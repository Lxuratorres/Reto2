import { co2, kilos, pesos } from '../../data/formato'
import { ImpactoDetalle, ImpactoKpis } from '../panel/Impacto'

export default function Transparencia({ data }) {
  const { impact, center } = data
  return (
    <>
      <ImpactoKpis data={impact} />
      <ImpactoDetalle data={impact} />
      <section className="com-card">
        <h2>Cuánto se le ha pagado a cada persona</h2>
        {!impact.personas.length && <p className="com-help">Aparecerá con la primera entrega.</p>}
        {impact.personas.length > 0 && (
          <div className="cen-scroll">
            <table className="ges-table">
              <thead>
                <tr>
                  <th scope="col">Reciclador</th>
                  <th scope="col">Entregas</th>
                  <th scope="col">Kilos</th>
                  <th scope="col">Pagado</th>
                  <th scope="col">CO₂ evitado</th>
                </tr>
              </thead>
              <tbody>
                {impact.personas.map((p) => (
                  <tr key={p.id}>
                    <th scope="row">
                      {p.nombre}
                      {p.carnet && <small className="cen-muted"> {p.carnet}</small>}
                    </th>
                    <td data-label="Entregas">{p.entregas}</td>
                    <td data-label="Kilos">{kilos(p.kg)}</td>
                    <td data-label="Pagado">{pesos(p.pagado)}</td>
                    <td data-label="CO₂ evitado">{co2(p.co2_kg)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <p className="com-note">
          Los nombres solo los ve tu centro. En la{' '}
          <a className="com-link" href={`#centro/${center.codigo}`} target="_blank" rel="noreferrer">
            ficha pública
          </a>{' '}
          salen los totales.
        </p>
      </section>
    </>
  )
}
