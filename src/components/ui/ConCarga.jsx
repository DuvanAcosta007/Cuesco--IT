import { useCarga } from '../../hooks/useCarga';
import CargandoPagina from './CargandoPagina';

// Muestra el esqueleto de carga la primera vez que se entra a una sección y luego su contenido.
// "clave" identifica la sección: al volver a ella se muestra al instante.
//   <ConCarga clave="equipos" esqueleto={{ indicadores: true }}><MiPagina /></ConCarga>
export default function ConCarga({ clave, esqueleto, children }) {
  const cargando = useCarga(clave);
  return cargando ? <CargandoPagina {...esqueleto} /> : children;
}
