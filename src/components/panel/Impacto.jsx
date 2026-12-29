import { co2, kilos, pesos, toneladas } from '../../data/formato'
import { BarList, Kpi } from './Piezas'
import './Centro.css'

// Dinero, kilos y huella de carbono. Las mismas cifras en el centro, en la cuenta del reciclador y en la ficha pública
export function ImpactoKpis({ data, own }) {
  return (
    <div className="com-kpis">
      <Kpi value={pesos(data.pagado)} name={own ? 'has ganado' : 'pagados a recicladores'} detail={`en ${data.entregas} ${data.entregas === 1 ? 'entrega' : 'entregas'}`} />
      <Kpi value={kilos(data.kg)} name={own ? 'has reciclado' : 'reciclados'} detail={toneladas(data.toneladas)} />
      <Kpi value={co2(data.co2_kg)} name="de CO₂ evitados" detail="huella de carbono estimada" />
      <Kpi
        value={pesos(data.precio_promedio_kg)}
        name="pagados por kilo"
        detail={own ? 'en promedio, con bonos' : `a ${data.recicladores} ${data.recicladores === 1 ? 'persona' : 'personas'}, con bonos`}
      />
    </div>
  )
}

export function ImpactoDetalle({ data }) {
  const months = data.por_mes.filter((m) => m.kg > 0 || m.pagado > 0)
  return (
    <div className="ges-columns">
      <section className="com-card">
        <h2>Últimos seis meses</h2>
        {!months.length && <p className="com-help">Todavía no hay entregas en este periodo.</p>}
        {months.length > 0 && <div className="cen-scroll">
          <table className="ges-table">
            <thead>
              <tr>
                <th scope="col">Mes</th>
                <th scope="col">Kilos</th>
                <th scope="col">Pagado</th>
                <th scope="col">CO₂ evitado</th>
              </tr>
            </thead>
            <tbody>
              {months.map((m) => (
                <tr key={`${m.mes}${m.anio}`}>
                  <th scope="row">
                    {m.mes} {m.anio}
                  </th>
                  <td data-label="Kilos">{kilos(m.kg)}</td>
                  <td data-label="Pagado">{pesos(m.pagado)}</td>
                  <td data-label="CO₂ evitado">{co2(m.co2_kg)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>}
      </section>
      <section className="com-card">
        <h2>Kilos por plástico</h2>
        {data.por_material.length ? (
          <BarList items={data.por_material.map((m) => [m.material, m.kg])} format={kilos} />
        ) : (
          <p className="com-help">Todavía no hay material registrado.</p>
        )}
        <p className="com-note">{data.metodo_co2}</p>
      </section>
    </div>
  )
}
