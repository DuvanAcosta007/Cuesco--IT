import Input from './ui/Input';
import { codigoEquipo, marcaModelo } from '../utils/helpers';

// Lista desplegable de equipos del inventario, con el mismo formato en actas y órdenes.
//   detalle(eq) = dato entre paréntesis (serie, área…) · vacio = texto si no hay equipos
export default function SelectorEquipo({ equipos, detalle, vacio, ...props }) {
  return (
    <Input as="select" {...props}>
      <option value="">{equipos.length ? 'Selecciona un equipo…' : vacio}</option>
      {equipos.map((eq) => (
        <option key={eq.id} value={eq.id}>
          {codigoEquipo(eq.id)} · {[eq.tipo, marcaModelo(eq)].filter(Boolean).join(' ')} ({detalle(eq)})
        </option>
      ))}
    </Input>
  );
}
