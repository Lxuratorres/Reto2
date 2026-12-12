import { myZone, myZonePoints } from '../../data/comunidad'
import { Kpi, Title } from '../panel/Piezas'
import ZoneMap from '../panel/ZoneMap'
import { CleanProgress } from './Piezas'

export default function MiZona() {
  return (
    <>
      <Title text="Lo que tu comunidad ha reportado este mes.">Así va {myZone.name}</Title>
      <div className="com-zone">
        <ZoneMap zone={myZone.name} points={myZonePoints} />
        <div className="com-zone-side">
          <div className="com-kpis">
            <Kpi value={myZone.active} name="puntos activos" detail={`${myZone.critical} son críticos`} />
            <Kpi value={myZone.neighbors} name="vecinos reportando" detail="este mes" />
            <Kpi value={myZone.average} name="nivel promedio" detail="de 5" />
            <Kpi value={myZone.response} name="tiempo de respuesta" detail="promedio" />
          </div>
          <section className="com-card com-zone-card">
            <CleanProgress />
          </section>
          <p className="com-note">Mapa ilustrativo y cifras de ejemplo</p>
        </div>
      </div>
    </>
  )
}
