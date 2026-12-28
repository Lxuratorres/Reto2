import { loadAcopio } from '../../data/acopioApi'
import Gestion, { Remoto } from '../panel/Gestion'
import Cartelera from './Cartelera'
import Entregar from './Entregar'
import Grupos from './Grupos'
import Inicio from './Inicio'
import Lotes from './Lotes'
import Recibir from './Recibir'
import Recicladores from './Recicladores'
import './Acopio.css'

const screens = {
  inicio: {
    label: 'Inicio',
    icon: 'home',
    text: 'Elige el siguiente paso de tu turno.',
    Screen: Inicio,
  },
  entregar: {
    label: 'Entregar saco',
    short: 'Entregar',
    icon: 'bag',
    text: 'Registra el saco vacío que se lleva cada reciclador.',
    Screen: Entregar,
  },
  recibir: {
    label: 'Recibir material',
    short: 'Recibir',
    icon: 'scan',
    text: 'Lee el saco, pesa lo que trae y paga.',
    Screen: Recibir,
  },
  recicladores: {
    label: 'Recicladores',
    short: 'Personas',
    icon: 'user',
    text: 'Busca a una persona o registra una nueva.',
    Screen: Recicladores,
  },
  grupos: {
    label: 'Grupos',
    icon: 'users',
    text: 'Cada persona está en un solo grupo y puede cambiar cuando quiera.',
    Screen: Grupos,
  },
  lotes: {
    label: 'Lotes y pedidos',
    short: 'Lotes',
    icon: 'truck',
    text: 'Arma lotes con el material verificado. Nunca se mezclan Grado A y B.',
    Screen: Lotes,
  },
  cartelera: {
    label: 'Cartelera',
    icon: 'screen',
    text: 'Para mostrar a los recicladores a dónde conviene ir hoy.',
    Screen: Cartelera,
  },
}

export default function Acopio({ view }) {
  return (
    <Remoto load={loadAcopio}>
      {(data) => (
        <Gestion base="acopio" role={data.center} screens={screens} initialData={data} view={view} reload={loadAcopio} />
      )}
    </Remoto>
  )
}
