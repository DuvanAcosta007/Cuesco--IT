import Input from './ui/Input';
import { codigoEquipo } from '../utils/helpers';

// Lista desplegable de equipos del inventario, con el mismo formato en actas y órdenes.
//   detalle(eq) = dato entre paréntesis (serie, área…) · vacio = texto si no hay equipos
export default function SelectorEquipo({ equipos, detalle, vacio, ...props }) {
  return (
    <Input as="select" {...props}>
      <option value="">{equipos.length ? 'Selecciona un equipo…' : vacio}</option>
      {equipos.map((eq) => (
        <option key={eq.id} value={eq.id}>
          {codigoEquipo(eq.id)} · {eq.tipo} {eq.marca} {eq.modelo} ({detalle(eq)})
        </option>
      ))}
    </Input>
  );
}
