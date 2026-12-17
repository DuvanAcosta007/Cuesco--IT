// Capa de datos. Hoy guarda en el navegador (localStorage); cuando exista el backend
// solo hay que reemplazar el cuerpo de estas funciones por llamadas a la API (fetch),
// sin tocar las páginas.
import { Store, sesion } from '../utils/store';
import { blobParaVer, errorArchivo, guardarBlob, MAX_BYTES_DEMO } from '../utils/documentos';
import { SEED } from './seed';
import { cedulaOculta, estadoFirma } from '../utils/firma';

const ahora = () => new Date().toISOString();
const MOTIVOS = ['Se dañó', 'No le gustó o no le sirve', 'Mejora o actualización', 'Otro'];
const DESTINOS = ['Disponible', 'En mantenimiento', 'Dado de baja'];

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
    actas: actas.listar().filter((a) => a.equipoId === equipoId || (a.accesorios ?? []).some((x) => x.equipoId === equipoId) || a.cambio?.retirado?.equipoId === equipoId),
    ordenes: ordenes.listar().filter((o) => o.equipoId === equipoId),
  };
}

// El superadministrador borra el equipo con todo lo que depende de él: sus actas, órdenes y documentos.
// Donde iba como accesorio de otra acta, solo se le quita de la lista.
export function eliminarEquipo(id) {
  for (const a of actas.listar()) {
    if (a.equipoId === id) {
      actas.eliminar(a.id);
      borrarDocumentosDe('acta', a.id);
    } else if ((a.accesorios ?? []).some((x) => x.equipoId === id)) {
      actas.actualizar(a.id, { accesorios: a.accesorios.filter((x) => x.equipoId !== id) });
    }
  }
  ordenes.listar().filter((o) => o.equipoId === id).forEach((o) => ordenes.eliminar(o.id));
  equipos.eliminar(id);
  borrarDocumentosDe('equipo', id);
  return { ok: true };
}

// Qué se borraría junto con el registro (para el aviso de confirmación).
export function impactoEliminacion(entidad, id) {
  const docs = (e, i) => documentosGuardados().filter((d) => d.entidad === e && d.entidadId === i).length;
  if (entidad === 'acta') {
    const a = actas.obtener(id);
    return { ok: true, impacto: { actas: 0, ordenes: 0, comoAccesorio: 0, firmada: estadoFirma(a) === 'verificada', documentos: docs('acta', id) } };
  }
  const delEquipo = actas.listar().filter((a) => a.equipoId === id);
  return {
    ok: true,
    impacto: {
      actas: delEquipo.length,
      actasFirmadas: delEquipo.filter((a) => estadoFirma(a) === 'verificada').length,
      comoAccesorio: actas.listar().filter((a) => a.equipoId !== id && (a.accesorios ?? []).some((x) => x.equipoId === id)).length,
      ordenes: ordenes.listar().filter((o) => o.equipoId === id).length,
      documentos: docs('equipo', id) + delEquipo.reduce((n, a) => n + docs('acta', a.id), 0),
    },
  };
}

// En modo demostración la única cuenta es el superadministrador: no hay solicitudes que pedir ni resolver.
export const listarEliminaciones = () => ({ ok: true, datos: [] });
export const solicitarEliminacion = () => ({ ok: false, error: 'En modo demostración puedes eliminar directamente.' });
export const resolverEliminacion = () => ({ ok: false, error: 'En modo demostración no hay solicitudes.' });
export const retirarEliminacion = () => ({ ok: false, error: 'En modo demostración no hay solicitudes.' });

export function guardarEquipo(id, datos) {
  if (id) {
    equipos.actualizar(id, datos);
    return { ok: true, equipo: equipos.obtener(id) };
  }
  return { ok: true, equipo: equipos.crear({ estado: 'Disponible', responsable: '', ...datos }) };
}

// ---------- Actas ----------

export const eliminarActa = (id) => {
  // Los cambios hechos sobre esta acta se conservan (pierden solo el enlace a ella).
  for (const a of actas.listar()) if (a.actaOrigenId === id) actas.actualizar(a.id, { actaOrigenId: null });
  actas.eliminar(id);
  borrarDocumentosDe('acta', id);
  return { ok: true };
};

export const detalleActa = (id) => actas.obtener(id);
export const cargarDatos = () => ({ ok: true });
export const vaciarCache = () => {};

export function registrarActa(datos, usuario) {
  const equipo = equipos.obtener(datos.equipoId);
  if (!equipo) return { ok: false, error: 'El equipo seleccionado ya no existe.' };

  // Accesorios (teclado, mouse…): cada uno sigue la misma regla de estado que el equipo principal.
  const ids = [...new Set(datos.accesorios ?? [])];
  if (ids.includes(equipo.id)) return { ok: false, error: 'El equipo principal no puede repetirse como accesorio.' };
  const esperado = datos.tipo === 'Devolución' ? 'Asignado' : 'Disponible';
  const accesorios = [];
  for (const id of ids) {
    const e = equipos.obtener(id);
    if (!e) return { ok: false, error: 'Un accesorio seleccionado ya no existe.' };
    if (e.estado !== esperado) return { ok: false, error: `El accesorio ${e.tipo} ${e.serie} no está ${esperado === 'Asignado' ? 'asignado' : 'disponible'}.` };
    accesorios.push(e);
  }

  // Laptop y PC de mesa exigen hostname (con él se identifica el equipo y su área); el equipo recuerda el último.
  const conHostname = ['PC de mesa', 'Laptop'].includes(equipo.tipo);
  const hostname = conHostname ? String(datos.hostname ?? '').trim().toUpperCase() : '';
  if (conHostname && !hostname) return { ok: false, campo: 'hostname', error: 'Escribe el hostname asignado al equipo.' };
  if (conHostname && !/^[A-Z0-9-]{1,15}$/.test(hostname)) return { ok: false, campo: 'hostname', error: 'Solo letras, números y guiones, sin espacios (máximo 15).' };

  const acta = actas.crear({
    accesorios: accesorios.map((e) => ({ equipoId: e.id, tipo: e.tipo, modelo: `${e.marca} ${e.modelo}`.trim(), serie: e.serie, telefono: e.telefono ?? '' })),
    tipo: datos.tipo,
    colaborador: datos.colaborador.trim(),
    cedula: datos.cedula.trim(),
    area: datos.area,
    cargo: datos.cargo.trim(),
    celular: (datos.celular ?? '').trim(),
    correo: (datos.correo ?? '').trim(),
    equipoId: equipo.id,
    dispositivo: equipo.tipo,
    modelo: `${equipo.marca} ${equipo.modelo}`.trim(),
    serie: equipo.serie,
    ram: equipo.ram ?? '',
    almacenamiento: equipo.almacenamiento ?? '',
    hostname,
    obs: datos.obs.trim(),
    tecnico: usuario.nombre,
    fecha: ahora(),
    firmada: false,
    estadoFirma: 'pendiente',
    fechaFirma: null,
  });

  for (const e of [equipo, ...accesorios]) {
    equipos.actualizar(
      e.id,
      datos.tipo === 'Devolución'
        ? { estado: 'Disponible', responsable: '' }
        : { estado: 'Asignado', responsable: datos.colaborador.trim() },
    );
  }
  if (hostname) equipos.actualizar(equipo.id, { hostname });
  return { ok: true, acta };
}

// Cambio de accesorio sobre un acta ya firmada: crea un acta nueva ligada a la original (que no se modifica).
export function registrarCambio(datos, usuario) {
  const lista = actas.listar();
  const origen = actas.obtener(datos.actaOrigenId);
  if (!origen) return { ok: false, error: 'El acta original ya no existe.' };
  if (!['Entrega', 'Préstamo temporal'].includes(origen.tipo)) return { ok: false, campo: 'actaOrigenId', error: 'El cambio se hace sobre un acta de entrega o de préstamo.' };
  if (!['verificada', 'por_verificar'].includes(estadoFirma(origen))) return { ok: false, campo: 'actaOrigenId', error: 'El acta original todavía no está firmada.' };
  if (datos.retiradoId === datos.nuevoId) return { ok: false, campo: 'nuevoId', error: 'El accesorio nuevo no puede ser el mismo que se retira.' };
  if (!MOTIVOS.includes(datos.motivo)) return { ok: false, campo: 'motivo', error: 'Selecciona el motivo del cambio.' };
  if (!DESTINOS.includes(datos.destino)) return { ok: false, campo: 'destino', error: 'Indica qué pasa con el accesorio retirado.' };

  const principal = equipos.obtener(origen.equipoId);
  if (!principal || principal.estado !== 'Asignado' || principal.responsable !== origen.colaborador) return { ok: false, campo: 'actaOrigenId', error: 'El equipo de esa acta ya no está asignado a esa persona.' };
  const delActa = new Set([origen, ...lista.filter((a) => a.actaOrigenId === origen.id)].flatMap((a) => (a.accesorios ?? []).map((x) => x.equipoId)));
  const retirado = equipos.obtener(datos.retiradoId);
  if (!retirado || !delActa.has(retirado.id) || retirado.estado !== 'Asignado' || retirado.responsable !== origen.colaborador) return { ok: false, campo: 'retiradoId', error: 'Ese accesorio ya no lo tiene la persona con esa acta.' };
  const nuevo = equipos.obtener(datos.nuevoId);
  if (!nuevo) return { ok: false, campo: 'nuevoId', error: 'El accesorio nuevo ya no existe.' };
  if (nuevo.estado !== 'Disponible') return { ok: false, campo: 'nuevoId', error: `El accesorio ${nuevo.tipo} ${nuevo.serie} no está disponible.` };
  if (nuevo.tipo !== retirado.tipo) return { ok: false, campo: 'nuevoId', error: `El accesorio nuevo debe ser del mismo tipo (${retirado.tipo}).` };

  const foto = (e) => ({ equipoId: e.id, tipo: e.tipo, modelo: `${e.marca} ${e.modelo}`.trim(), serie: e.serie, telefono: e.telefono ?? '' });
  const acta = actas.crear({
    tipo: 'Cambio de accesorio',
    colaborador: origen.colaborador, cedula: origen.cedula, area: origen.area, cargo: origen.cargo, celular: origen.celular ?? '', correo: origen.correo ?? '',
    equipoId: principal.id, dispositivo: principal.tipo, modelo: `${principal.marca} ${principal.modelo}`.trim(), serie: principal.serie,
    ram: principal.ram ?? '', almacenamiento: principal.almacenamiento ?? '', hostname: principal.hostname || origen.hostname || '',
    obs: '', tecnico: usuario.nombre, fecha: ahora(),
    accesorios: [foto(nuevo)],
    actaOrigenId: origen.id,
    cambio: { retirado: foto(retirado), nuevo: foto(nuevo), motivo: datos.motivo, destino: datos.destino, detalle: (datos.detalle ?? '').trim() },
    firmada: false, estadoFirma: 'pendiente', fechaFirma: null, // la firma del colaborador es obligatoria
  });
  equipos.actualizar(nuevo.id, { estado: 'Asignado', responsable: origen.colaborador });
  equipos.actualizar(retirado.id, { estado: datos.destino, responsable: '' });
  return { ok: true, acta };
}

// ---------- Firma de actas por enlace ----------
// El colaborador NO tiene cuenta: recibe un enlace con un token aleatorio. Para abrir el acta debe escribir su
// cédula (la del acta); tras 5 intentos fallidos el enlace se bloquea. Puede firmar dibujando o subiendo una imagen,
// y el área de IT revisa la firma: solo cuando la verifica el acta queda autorizada.
// En el backend el token se guardará como hash, y la IP y el momento de la firma los registrará el servidor.

const VIGENCIA_ENLACE_MS = 7 * 24 * 60 * 60 * 1000;
const MAX_INTENTOS_CEDULA = 5;
const soloDigitos = (v) => String(v ?? '').replace(/\D/g, '');

const nuevoToken = () => {
  const bytes = crypto.getRandomValues(new Uint8Array(24));
  return btoa(String.fromCharCode(...bytes)).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '');
};

const vigente = (acta) => !acta.bloqueado && acta.token && acta.tokenExpira && new Date(acta.tokenExpira) > new Date();
const porToken = (token) => (token ? actas.listar().find((a) => a.token === token) : null);

// Devuelve el token vigente del acta (o crea uno nuevo, que también desbloquea el enlace) para armar el enlace de firma.
export function generarEnlaceFirma(id) {
  const acta = actas.obtener(id);
  if (!acta) return { ok: false, error: 'El acta ya no existe.' };
  const estado = estadoFirma(acta);
  if (estado === 'verificada' || estado === 'por_verificar') return { ok: false, error: 'Esta acta ya fue firmada.' };
  if (vigente(acta)) return { ok: true, token: acta.token };
  const token = nuevoToken();
  actas.actualizar(id, { token, tokenExpira: new Date(Date.now() + VIGENCIA_ENLACE_MS).toISOString(), bloqueado: false, intentosCedula: 0 });
  return { ok: true, token };
}

export const guardarContacto = (id, { celular, correo }) => actas.actualizar(id, { celular: celular.trim(), correo: correo.trim() });

// Estado del enlace SIN revelar nada del acta (es lo único que se ve antes de escribir la cédula).
// 'cedula' = el enlace sirve y falta la cédula · 'invalido' · 'vencido' · 'bloqueado'
export function estadoEnlace(token) {
  const acta = porToken(token);
  if (!acta) return 'invalido';
  if (acta.bloqueado) return 'bloqueado';
  const estado = estadoFirma(acta);
  if (estado === 'verificada' || estado === 'por_verificar') return 'cedula';
  return vigente(acta) ? 'cedula' : 'vencido';
}

// Comprueba la cédula y cuenta los intentos fallidos; al quinto el enlace se bloquea. Devuelve null si coincide.
function validarCedula(acta, cedula) {
  if (soloDigitos(cedula) === soloDigitos(acta.cedula)) {
    if (acta.intentosCedula) actas.actualizar(acta.id, { intentosCedula: 0 });
    return null;
  }
  const intentos = (acta.intentosCedula ?? 0) + 1;
  if (intentos >= MAX_INTENTOS_CEDULA) {
    actas.actualizar(acta.id, { bloqueado: true, intentosCedula: 0 });
    return { ok: false, bloqueado: true, error: 'Demasiados intentos con una cédula incorrecta. Por seguridad el enlace se bloqueó: pide al área de IT que te envíe uno nuevo.' };
  }
  actas.actualizar(acta.id, { intentosCedula: intentos });
  return { ok: false, error: `La cédula no coincide con la del acta. Te quedan ${MAX_INTENTOS_CEDULA - intentos} ${MAX_INTENTOS_CEDULA - intentos === 1 ? 'intento' : 'intentos'}.` };
}

// Datos mínimos que ve el colaborador (sin técnico, sin cédula completa, sin ids internos de otros registros).
const datosPublicos = (acta) => ({
  estado: { verificada: 'verificada', por_verificar: 'por_verificar' }[estadoFirma(acta)] ?? 'firmable',
  acta: {
    id: acta.id, tipo: acta.tipo, fecha: acta.fecha, colaborador: acta.colaborador, cedulaParcial: cedulaOculta(acta.cedula),
    area: acta.area, cargo: acta.cargo, dispositivo: acta.dispositivo, modelo: acta.modelo, serie: acta.serie, ram: acta.ram ?? '', almacenamiento: acta.almacenamiento ?? '', hostname: acta.hostname ?? '',
    accesorios: (acta.accesorios ?? []).map(({ tipo, modelo, serie, telefono }) => ({ tipo, modelo, serie, telefono: telefono ?? '' })),
    obs: acta.obs, motivoRechazo: acta.motivoRechazo ?? '', fechaFirma: acta.fechaFirma, fechaVerificacion: acta.fechaVerificacion ?? null,
  },
});

// Abre el acta solo si la cédula coincide con la del acta.
export function abrirConCedula(token, cedula) {
  const estado = estadoEnlace(token);
  if (estado !== 'cedula') return { ok: false, bloqueado: estado === 'bloqueado', estado, error: 'Este enlace ya no sirve.' };
  const acta = porToken(token);
  const fallo = validarCedula(acta, cedula);
  if (fallo) return fallo;
  return { ok: true, ...datosPublicos(acta) };
}

// La cédula se vuelve a comprobar al firmar: el servidor no confía en que la pantalla ya la haya validado.
export function firmarConToken(token, { firma, origen, cedula, evidencia, huella, dispositivo }) {
  if (estadoEnlace(token) !== 'cedula') return { ok: false, error: 'Este enlace ya no permite firmar.' };
  const acta = porToken(token);
  if (!['pendiente', 'rechazada'].includes(estadoFirma(acta))) return { ok: false, error: 'Esta acta ya fue firmada.' };
  const fallo = validarCedula(acta, cedula);
  if (fallo) return fallo;

  actas.actualizar(acta.id, {
    estadoFirma: 'por_verificar', firmada: false, firma, firmaOrigen: origen, firmaEvidencia: evidencia, firmaHuella: huella,
    firmaDispositivo: dispositivo, cedulaConfirmada: true, fechaFirma: ahora(), motivoRechazo: '',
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

// ---------- Documentos adjuntos (equipos y actas) ----------
// En modo demostración los archivos se guardan en el navegador (por eso el límite es de 1 MB); con el backend van a la base de datos.

const documentosGuardados = () => Store.get('documentos', []);
const sinContenido = ({ contenido, ...datos }) => datos; // eslint-disable-line no-unused-vars

function borrarDocumentosDe(entidad, entidadId) {
  Store.set('documentos', documentosGuardados().filter((d) => !(d.entidad === entidad && d.entidadId === entidadId)));
}

export const listarDocumentos = async (entidad, id) => ({
  ok: true,
  documentos: documentosGuardados().filter((d) => d.entidad === entidad && d.entidadId === id).map(sinContenido),
});

const leerComoTexto = (archivo) =>
  new Promise((ok, fallo) => {
    const lector = new FileReader();
    lector.onload = () => ok(lector.result);
    lector.onerror = () => fallo(lector.error);
    lector.readAsDataURL(archivo);
  });

export async function subirDocumento(entidad, id, archivo) {
  const error = errorArchivo(archivo, MAX_BYTES_DEMO);
  if (error) return { ok: false, error };
  const lista = documentosGuardados();
  const doc = {
    id: lista.reduce((max, d) => Math.max(max, d.id), 0) + 1,
    entidad, entidadId: id, nombre: archivo.name, tipo: archivo.type || 'application/octet-stream', tamano: archivo.size,
    subidoPor: sesion.get()?.nombre ?? 'Usuario', creadoEn: ahora(), contenido: await leerComoTexto(archivo),
  };
  try {
    Store.set('documentos', [doc, ...lista]);
  } catch {
    return { ok: false, error: 'El navegador no tiene más espacio para guardar documentos en modo demostración.' };
  }
  return { ok: true, documento: sinContenido(doc) };
}

export async function descargarDocumento(doc) {
  const guardado = documentosGuardados().find((d) => d.id === doc.id);
  if (!guardado) return { ok: false, error: 'El documento ya no existe.' };
  guardarBlob(await (await fetch(guardado.contenido)).blob(), guardado.nombre);
  return { ok: true };
}

export async function obtenerDocumento(doc) {
  const guardado = documentosGuardados().find((d) => d.id === doc.id);
  if (!guardado) return { ok: false, error: 'El documento ya no existe.' };
  return { ok: true, blob: blobParaVer(await (await fetch(guardado.contenido)).blob(), guardado) };
}

export const eliminarDocumento = async (id) => {
  Store.set('documentos', documentosGuardados().filter((d) => d.id !== id));
  return { ok: true };
};

// ---------- Demo ----------

export const restablecerDemo = () => Store.limpiarTodo();
