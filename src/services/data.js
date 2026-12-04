// Capa de datos. Hoy guarda en el navegador (localStorage); cuando exista el backend
// solo hay que reemplazar el cuerpo de estas funciones por llamadas a la API (fetch),
// sin tocar las páginas.
import { Store } from '../utils/store';
import { SEED } from './seed';
import { cedulaOculta, estadoFirma } from '../utils/firma';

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
    estadoFirma: 'pendiente',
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

// ---------- Firma de actas por enlace ----------
// El colaborador NO tiene cuenta: recibe un enlace con un token aleatorio y solo puede ver y firmar su acta.
// El administrador de IT revisa la firma (puede ser una imagen cualquiera) y solo entonces el acta queda autorizada.
// En el backend el token se guardará como hash, y la IP y el momento de la firma los registrará el servidor.

const VIGENCIA_ENLACE_MS = 7 * 24 * 60 * 60 * 1000;

const nuevoToken = () => {
  const bytes = crypto.getRandomValues(new Uint8Array(24));
  return btoa(String.fromCharCode(...bytes)).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '');
};

const vigente = (acta) => acta.token && acta.tokenExpira && new Date(acta.tokenExpira) > new Date();

// Devuelve el token vigente del acta (o crea uno nuevo) para armar el enlace de firma.
export function generarEnlaceFirma(id) {
  const acta = actas.obtener(id);
  if (!acta) return { ok: false, error: 'El acta ya no existe.' };
  const estado = estadoFirma(acta);
  if (estado === 'verificada' || estado === 'por_verificar') return { ok: false, error: 'Esta acta ya fue firmada.' };
  if (vigente(acta)) return { ok: true, token: acta.token };
  const token = nuevoToken();
  actas.actualizar(id, { token, tokenExpira: new Date(Date.now() + VIGENCIA_ENLACE_MS).toISOString() });
  return { ok: true, token };
}

export const guardarContacto = (id, { celular, correo }) => actas.actualizar(id, { celular: celular.trim(), correo: correo.trim() });

// Datos mínimos que ve el colaborador (sin técnico, sin cédula completa, sin ids internos de otros registros).
export function actaPorToken(token) {
  const acta = token ? actas.listar().find((a) => a.token === token) : null;
  if (!acta) return { estado: 'invalido', acta: null };
  const publica = {
    id: acta.id, tipo: acta.tipo, fecha: acta.fecha, colaborador: acta.colaborador, cedulaParcial: cedulaOculta(acta.cedula),
    area: acta.area, cargo: acta.cargo, dispositivo: acta.dispositivo, modelo: acta.modelo, serie: acta.serie,
    obs: acta.obs, motivoRechazo: acta.motivoRechazo ?? '', fechaFirma: acta.fechaFirma, fechaVerificacion: acta.fechaVerificacion ?? null,
  };
  const estadoActa = estadoFirma(acta);
  if (estadoActa === 'verificada' || estadoActa === 'por_verificar') return { estado: estadoActa, acta: publica };
  if (!vigente(acta)) return { estado: 'vencido', acta: null };
  return { estado: 'firmable', acta: publica };
}

const MAX_INTENTOS_CEDULA = 5;
const soloDigitos = (v) => String(v ?? '').replace(/\D/g, '');

// Para firmar el colaborador debe escribir su número de cédula: solo él (o quien tenga el enlace Y su cédula)
// puede firmar. Tras 5 intentos fallidos el enlace se bloquea y IT debe enviar uno nuevo.
export function firmarConToken(token, { firma, cedula, evidencia, huella, dispositivo }) {
  const { estado } = actaPorToken(token);
  if (estado !== 'firmable') return { ok: false, error: 'Este enlace ya no permite firmar.' };
  const acta = actas.listar().find((a) => a.token === token);

  if (soloDigitos(cedula) !== soloDigitos(acta.cedula)) {
    const intentos = (acta.intentosCedula ?? 0) + 1;
    if (intentos >= MAX_INTENTOS_CEDULA) {
      actas.actualizar(acta.id, { intentosCedula: 0, tokenExpira: ahora() });
      return { ok: false, bloqueado: true, error: 'Demasiados intentos con una cédula incorrecta. Por seguridad el enlace se bloqueó: pide a IT que te envíe uno nuevo.' };
    }
    actas.actualizar(acta.id, { intentosCedula: intentos });
    return { ok: false, campo: 'cedula', error: `La cédula no coincide con la del acta. Te quedan ${MAX_INTENTOS_CEDULA - intentos} intentos.` };
  }

  actas.actualizar(acta.id, {
    estadoFirma: 'por_verificar', firmada: false, firma, firmaOrigen: 'dibujada', firmaEvidencia: evidencia, firmaHuella: huella,
    firmaDispositivo: dispositivo, cedulaConfirmada: true, intentosCedula: 0, fechaFirma: ahora(), motivoRechazo: '',
  });
  return { ok: true };
}

export function verificarFirma(id, usuario) {
  actas.actualizar(id, { estadoFirma: 'verificada', firmada: true, verificadaPor: usuario.nombre, fechaVerificacion: ahora(), motivoRechazo: '' });
}

// La firma rechazada se descarta y el mismo enlace vuelve a servir (con vigencia renovada) para firmar de nuevo.
export function rechazarFirma(id, usuario, motivo) {
  actas.actualizar(id, {
    estadoFirma: 'rechazada', firmada: false, firma: null, firmaOrigen: null, firmaEvidencia: null, cedulaConfirmada: false, fechaFirma: null,
    motivoRechazo: motivo.trim(), verificadaPor: usuario.nombre, fechaVerificacion: ahora(),
    tokenExpira: new Date(Date.now() + VIGENCIA_ENLACE_MS).toISOString(),
  });
}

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
