// Excel para auditoría: tres hojas que permiten cuadrar lo que se firmó con lo que hay hoy.
//   1 · Equipos (estado actual)  → qué tiene cada persona hoy y qué acta lo respalda
//   2 · Actas (historial)        → cada acta tal como se firmó, más lo que cambió después
//   3 · Cambios y bajas          → bitácora de cada cambio de accesorio: cuándo, de quién, por qué y a dónde fue el retirado
// La librería se carga solo al exportar (pesa y casi nadie la usa a diario).
import { codigoActa, codigoEquipo, marcaModelo } from './helpers';
import { ESTADOS_FIRMA, estadoFirma } from './firma';
import { cambiosDe, esCambio } from './cambios';

const ENCABEZADO = { fontWeight: 'bold', color: '#ffffff', backgroundColor: '#065f46', alignVertical: 'center' };
const AMARILLO = '#fff7cc';
const ROJO = '#fde2e2';

const fecha = (f) => (f ? { value: new Date(f), type: Date, format: 'dd/mm/yyyy hh:mm' } : '');
const celda = (value, extra = {}) => ({ value: value ?? '', ...extra });
// Filtro (las flechitas) sobre toda la tabla: el encabezado y todas las filas.
const filtro = (columnas, filas) => ({ from: { row: 1, column: 1 }, to: { row: filas + 1, column: columnas } });
const textoAcc = (a) => `${a.tipo} ${a.serie}`;

// Accesorios que la persona tiene hoy por esa acta: los entregados + los nuevos de cada cambio − los retirados.
function accesoriosActuales(acta, lista) {
  const actuales = new Map((acta.accesorios ?? []).map((a) => [a.equipoId, a]));
  for (const c of cambiosDe(acta, lista)) {
    if (!c.cambio) continue;
    actuales.delete(c.cambio.retirado.equipoId);
    actuales.set(c.cambio.nuevo.equipoId, c.cambio.nuevo);
  }
  return [...actuales.values()];
}

// Última acta en la que aparece el equipo (como principal, accesorio o retirado) y qué papel tuvo.
function ultimaActaDe(equipo, lista) {
  const orden = (x, y) => new Date(y.fecha) - new Date(x.fecha) || y.id - x.id;
  const donde = lista
    // El acta de cambio repite el equipo principal de la entrega: para el principal cuenta la entrega, no el cambio.
    .filter((a) => (a.equipoId === equipo.id && !esCambio(a)) || (a.accesorios ?? []).some((x) => x.equipoId === equipo.id) || a.cambio?.retirado?.equipoId === equipo.id)
    .sort(orden)[0];
  if (!donde) return { texto: '', cambio: false, retirado: false };
  if (donde.cambio?.retirado?.equipoId === equipo.id) return { texto: `Retirado en ${codigoActa(donde.id)}`, cambio: true, retirado: true };
  if (donde.tipo === 'Devolución') return { texto: `Devuelto en ${codigoActa(donde.id)}`, cambio: false, retirado: false };
  return { texto: codigoActa(donde.id) + (esCambio(donde) ? ' (cambio)' : ''), cambio: esCambio(donde), retirado: false };
}

function hojaEquipos(listaEquipos, lista) {
  const cab = ['Código', 'Tipo', 'Marca y modelo', 'Serial', 'Hostname', 'RAM', 'Almacenamiento', 'Estado', 'Asignado a', 'Área', 'Acta de respaldo'];
  const filas = [...listaEquipos].sort((a, b) => a.id - b.id).map((e) => {
    const u = ultimaActaDe(e, lista);
    const fondo = u.retirado ? ROJO : u.cambio && e.estado === 'Asignado' ? AMARILLO : undefined;
    const c = (v) => celda(v, fondo ? { backgroundColor: fondo } : {});
    return [c(codigoEquipo(e.id)), c(e.tipo), c(marcaModelo(e) || `${e.marca} ${e.modelo}`.trim()), c(e.serie), c(e.hostname), c(e.ram), c(e.almacenamiento), c(e.estado), c(e.responsable), c(e.area), c(u.texto)];
  });
  return { sheet: 'Equipos (estado actual)', data: [cab.map((t) => celda(t, ENCABEZADO)), ...filas], columns: [10, 14, 26, 20, 16, 10, 16, 16, 26, 16, 26].map((width) => ({ width })), stickyRowsCount: 1, autoFilter: filtro(cab.length, filas.length) };
}

function hojaActas(lista) {
  const cab = ['N.° acta', 'Fecha', 'Tipo', 'Colaborador', 'Cédula', 'Área', 'Cargo', 'Equipo', 'Serial', 'Hostname', 'RAM', 'Almacenamiento', 'Accesorios entregados (como se firmó)', 'Accesorios actuales', 'Cambios posteriores', 'Acta original', 'Técnico', 'Estado de la firma', 'Fecha de firma', 'Verificada por'];
  const filas = [...lista].sort((a, b) => b.id - a.id).map((a) => {
    const cambio = esCambio(a);
    const esBase = ['Entrega', 'Préstamo temporal'].includes(a.tipo);
    const posteriores = esBase ? cambiosDe(a, lista) : [];
    const fondo = cambio ? { backgroundColor: AMARILLO } : {};
    const c = (v) => celda(v, fondo);
    const fechaCelda = (f) => (f ? { ...fecha(f), ...fondo } : c(''));
    return [
      c(codigoActa(a.id)), fechaCelda(a.fecha), c(a.tipo), c(a.colaborador), c(a.cedula), c(a.area), c(a.cargo), c(`${a.dispositivo} ${a.modelo}`.trim()), c(a.serie), c(a.hostname), c(a.ram), c(a.almacenamiento),
      c((a.accesorios ?? []).map(textoAcc).join(' · ')),
      c(esBase ? accesoriosActuales(a, lista).map(textoAcc).join(' · ') : ''),
      posteriores.length ? celda(posteriores.map((p) => `${codigoActa(p.id)}: ${p.cambio.retirado.serie} → ${p.cambio.nuevo.serie}`).join(' | '), { backgroundColor: AMARILLO, fontWeight: 'bold' }) : c(''),
      c(cambio ? (a.actaOrigenId ? codigoActa(a.actaOrigenId) : '(eliminada)') : ''),
      c(a.tecnico), c(ESTADOS_FIRMA[estadoFirma(a)]?.texto ?? ''), fechaCelda(a.fechaFirma), c(a.verificadaPor ?? ''),
    ];
  });
  return { sheet: 'Actas (historial)', data: [cab.map((t) => celda(t, ENCABEZADO)), ...filas], columns: [10, 17, 18, 26, 13, 16, 20, 26, 18, 16, 9, 15, 38, 38, 34, 12, 18, 14, 17, 18].map((width) => ({ width })), stickyRowsCount: 1, autoFilter: filtro(cab.length, filas.length) };
}

function hojaCambios(lista) {
  const cab = ['Acta de cambio', 'Fecha', 'Colaborador', 'Cédula', 'Hostname', 'Acta original', 'Tipo de accesorio', 'Retirado (serial)', 'Entregado (serial)', 'Motivo', 'Destino del retirado', 'Detalle', 'Técnico', 'Firmada', 'Fecha de firma'];
  const filas = lista.filter((a) => esCambio(a) && a.cambio).sort((a, b) => b.id - a.id).map((a) => {
    const baja = a.cambio.destino === 'Dado de baja';
    const estado = estadoFirma(a);
    return [
      celda(codigoActa(a.id)), fecha(a.fecha), celda(a.colaborador), celda(a.cedula), celda(a.hostname), celda(a.actaOrigenId ? codigoActa(a.actaOrigenId) : '(eliminada)'),
      celda(a.cambio.retirado.tipo), celda(a.cambio.retirado.serie), celda(a.cambio.nuevo.serie), celda(a.cambio.motivo),
      celda(a.cambio.destino, baja ? { backgroundColor: ROJO, fontWeight: 'bold' } : {}), celda(a.cambio.detalle), celda(a.tecnico),
      celda(estado === 'verificada' ? 'Sí' : 'No', estado === 'verificada' ? {} : { backgroundColor: ROJO }), fecha(a.fechaFirma),
    ];
  });
  return { sheet: 'Cambios y bajas', data: [cab.map((t) => celda(t, ENCABEZADO)), ...filas], columns: [14, 17, 26, 13, 16, 12, 16, 18, 18, 26, 20, 34, 18, 10, 17].map((width) => ({ width })), stickyRowsCount: 1, autoFilter: filtro(cab.length, filas.length) };
}

// Genera el libro y lo guarda (hoja 3 con filas solo si ya hubo cambios).
export async function descargarExcelAuditoria({ equipos, actas }) {
  const { default: escribir } = await import('write-excel-file/browser');
  const hoy = new Date().toISOString().slice(0, 10);
  await escribir([hojaEquipos(equipos, actas), hojaActas(actas), hojaCambios(actas)], { fontFamily: 'Calibri', fontSize: 11 }).toFile(`auditoria-inventario-${hoy}.xlsx`);
}
