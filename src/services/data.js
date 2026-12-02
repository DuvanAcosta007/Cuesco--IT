// Capa de datos. Hoy guarda en el navegador (localStorage); cuando exista el backend
// solo hay que reemplazar el cuerpo de estas funciones por llamadas a la API (fetch),
// sin tocar las páginas.
import { Store } from '../utils/store';
import { SEED } from './seed';

const ahora = () => new Date().toISOString();

// Los ids antiguos eran Date.now() o números al azar: se ignoran los muy grandes
// para que la numeración nueva siga siendo corta y consecutiva.
const calcularSiguienteId = (lista) =>
  lista.reduce((max, r) => (r.id < 1e6 ? Math.max(max, Number(r.id) || 0) : max), 0) + 1;

function coleccion(nombre) {
  const listar = () => Store.get(nombre, SEED[nombre] ?? []);
  const guardar = (lista) => Store.set(nombre, lista);
  return {
    listar,
    siguienteId: () => calcularSiguienteId(listar()),
    obtener: (id) => listar().find((r) => r.id === id) ?? null,
    crear(datos) {
      const lista = listar();
      const nuevo = { id: calcularSiguienteId(lista), ...datos };
      guardar([nuevo, ...lista]);
      return nuevo;
    },
    actualizar(id, cambios) {
      guardar(listar().map((r) => (r.id === id ? { ...r, ...cambios } : r)));
    },
    eliminar(id) {
      guardar(listar().filter((r) => r.id !== id));
    },
  };
}

export const usuarios = coleccion('usuarios');
export const equipos = coleccion('equipos');
export const actas = coleccion('actas');
export const ordenes = coleccion('ordenes');

// ---------- Equipos ----------

export const serieDuplicada = (serie, exceptoId = null) =>
  equipos
    .listar()
    .some((e) => e.id !== exceptoId && e.serie.trim().toLowerCase() === serie.trim().toLowerCase());

export function historialEquipo(equipoId) {
  return {
    actas: actas.listar().filter((a) => a.equipoId === equipoId),
    ordenes: ordenes.listar().filter((o) => o.equipoId === equipoId),
  };
}

// Un equipo con historial no se borra: se da de baja para conservar la trazabilidad.
export function eliminarEquipo(id) {
  const { actas: a, ordenes: o } = historialEquipo(id);
  if (a.length || o.length) {
    return { ok: false, error: 'El equipo tiene actas u órdenes asociadas. Mejor cámbialo a "Dado de baja".' };
  }
  equipos.eliminar(id);
  return { ok: true };
}

// ---------- Actas ----------

export function registrarActa(datos, usuario) {
  const equipo = equipos.obtener(datos.equipoId);
  if (!equipo) return { ok: false, error: 'El equipo seleccionado ya no existe.' };

  const acta = actas.crear({
    tipo: datos.tipo,
    colaborador: datos.colaborador.trim(),
    cedula: datos.cedula.trim(),
    area: datos.area,
    cargo: datos.cargo.trim(),
    equipoId: equipo.id,
    dispositivo: equipo.tipo,
    modelo: `${equipo.marca} ${equipo.modelo}`.trim(),
    serie: equipo.serie,
    obs: datos.obs.trim(),
    tecnico: usuario.nombre,
    fecha: ahora(),
    firmada: false,
    fechaFirma: null,
  });

  equipos.actualizar(
    equipo.id,
    datos.tipo === 'Devolución'
      ? { estado: 'Disponible', responsable: '' }
      : { estado: 'Asignado', responsable: datos.colaborador.trim() },
  );
  return { ok: true, acta };
}

export const firmarActa = (id) => actas.actualizar(id, { firmada: true, fechaFirma: ahora() });

// ---------- Órdenes de mantenimiento ----------

function liberarEquipo(equipoId) {
  const equipo = equipos.obtener(equipoId);
  if (equipo && equipo.estado === 'En mantenimiento') {
    equipos.actualizar(equipoId, { estado: equipo.responsable ? 'Asignado' : 'Disponible' });
  }
}

export function registrarOrden(datos, usuario) {
  const equipo = equipos.obtener(datos.equipoId);
  if (!equipo) return { ok: false, error: 'El equipo seleccionado ya no existe.' };

  const orden = ordenes.crear({
    equipoId: equipo.id,
    equipo: `${equipo.tipo} ${equipo.marca} ${equipo.modelo}`.trim(),
    serie: equipo.serie,
    tipo: datos.tipo,
    area: equipo.area,
    desc: datos.desc.trim(),
    estado: 'Abierta',
    fecha: ahora(),
    fechaCierre: null,
    tecnico: usuario.nombre,
  });
  if (equipo.estado !== 'Dado de baja') equipos.actualizar(equipo.id, { estado: 'En mantenimiento' });
  return { ok: true, orden };
}

export const editarOrden = (id, datos) =>
  ordenes.actualizar(id, { tipo: datos.tipo, desc: datos.desc.trim() });

export function cambiarEstadoOrden(id, estado) {
  const orden = ordenes.obtener(id);
  if (!orden) return;
  ordenes.actualizar(id, { estado, fechaCierre: estado === 'Cerrada' ? ahora() : null });
  if (!orden.equipoId) return;
  if (estado === 'Cerrada') {
    liberarEquipo(orden.equipoId);
  } else {
    const equipo = equipos.obtener(orden.equipoId);
    if (equipo && equipo.estado !== 'Dado de baja') equipos.actualizar(equipo.id, { estado: 'En mantenimiento' });
  }
}

export function eliminarOrden(id) {
  const orden = ordenes.obtener(id);
  if (orden && orden.estado !== 'Cerrada' && orden.equipoId) liberarEquipo(orden.equipoId);
  ordenes.eliminar(id);
}

// ---------- Demo ----------

export const restablecerDemo = () => Store.limpiarTodo();
