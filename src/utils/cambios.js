// Cambio de accesorio: reglas que usa la pantalla para ofrecer solo lo que el servidor va a aceptar.
import { TIPO_CAMBIO } from './constants';
import { estadoFirma } from './firma';

export const esCambio = (acta) => acta.tipo === TIPO_CAMBIO;

// Cambios hechos sobre un acta (del más antiguo al más reciente).
export const cambiosDe = (acta, lista) =>
  lista.filter((a) => a.actaOrigenId === acta.id).sort((x, y) => new Date(x.fecha) - new Date(y.fecha));

// Accesorios que la persona todavía tiene gracias a esa acta (los entregados con ella o en cambios posteriores).
export function accesoriosRetirables(origen, lista, equipos) {
  const ids = new Set([origen, ...cambiosDe(origen, lista)].flatMap((a) => (a.accesorios ?? []).map((x) => x.equipoId)));
  return equipos.filter((e) => ids.has(e.id) && e.estado === 'Asignado' && e.responsable === origen.colaborador);
}

// Actas sobre las que se puede hacer un cambio: entregas o préstamos ya firmados, con el equipo todavía en manos de la persona y algún accesorio por cambiar.
export function actasConCambioPosible(lista, equipos) {
  return lista.filter((a) => {
    if (!['Entrega', 'Préstamo temporal'].includes(a.tipo)) return false;
    if (!['verificada', 'por_verificar'].includes(estadoFirma(a))) return false;
    const principal = equipos.find((e) => e.id === a.equipoId);
    return principal?.estado === 'Asignado' && principal.responsable === a.colaborador && accesoriosRetirables(a, lista, equipos).length > 0;
  });
}

// "Teclado · Genius · Serial KB-2201 → Teclado · Logitech K120 · Serial KB-3300" para listas y la bitácora.
export const resumenCambio = (a) => `${a.cambio.retirado.serie} → ${a.cambio.nuevo.serie}`;
