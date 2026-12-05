import Badge from '../components/ui/Badge';
import { TONO_ESTADO_ORDEN } from './constants';
import { codigoActa, codigoOrden, estadoDe } from './helpers';

// Elementos de las líneas de tiempo (actividad reciente del Dashboard, hoja de vida de un equipo).
// Cada elemento: { clave, fecha, titulo, detalle, badge }.
export const itemActa = (a, { detalle, badge }) => ({
  clave: `a${a.id}`,
  fecha: a.fecha,
  titulo: `${codigoActa(a.id)} · ${a.tipo}`,
  detalle,
  badge,
});

export const itemOrden = (o, detalle) => {
  const estado = estadoDe(o);
  return {
    clave: `o${o.id}`,
    fecha: o.fecha,
    titulo: `${codigoOrden(o.id)} · ${o.tipo}`,
    detalle,
    badge: <Badge tono={TONO_ESTADO_ORDEN[estado]}>{estado}</Badge>,
  };
};

export const masRecientePrimero = (a, b) => new Date(b.fecha) - new Date(a.fecha);
