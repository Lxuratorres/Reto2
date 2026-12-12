import { benefits } from '../../data/comunidad'
import { Title } from '../panel/Piezas'
import { ContributionKpis, NextBenefit } from './Piezas'

export default function Beneficios({ reports }) {
  return (
    <>
      <Title text="Cada reporte verificado te acerca a un beneficio.">Tu aporte vale</Title>
      <ContributionKpis reports={reports} />
      <NextBenefit reports={reports} />
      <ul className="com-benefits">
        {benefits.map((b) => (
          <li key={b.title} className="com-card">
            <img src={b.img} alt="" />
            <h2>{b.title}</h2>
            <p>{b.desc}</p>
          </li>
        ))}
      </ul>
      <p className="com-note">Cifras y premios de ejemplo; las condiciones se definirán más adelante.</p>
    </>
  )
}
