import { useCarga } from '../../hooks/useCarga';
import CargandoPagina from './CargandoPagina';

// Muestra el esqueleto de carga al entrar a una sección y luego su contenido.
//   <ConCarga esqueleto={{ indicadores: true }}><MiPagina /></ConCarga>
export default function ConCarga({ esqueleto, children }) {
  const cargando = useCarga();
  return cargando ? <CargandoPagina {...esqueleto} /> : children;
}
