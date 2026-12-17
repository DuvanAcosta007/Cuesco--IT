// Capa de datos conectada al backend (PostgreSQL). Tiene las mismas funciones que dataLocal.js:
// las lecturas salen de una copia en memoria (rápidas, para que cambiar de vista sea instantáneo)
// y cada escritura va al servidor y luego vuelve a cargar esa copia.
import { bajarArchivo, DELETE, GET, PATCH, POST, PUT, subirArchivo } from './api';
import { blobParaVer, guardarBlob } from '../utils/documentos';

let cache = { equipos: [], actas: [], ordenes: [] };

const lectura = (nombre) => ({
  listar: () => cache[nombre],
  obtener: (id) => cache[nombre].find((r) => r.id === id) ?? null,
});

export const equipos = lectura('equipos');
export const actas = lectura('actas');
export const ordenes = lectura('ordenes');

// Carga (o recarga) todo desde el servidor. Devuelve { ok, error }.
export async function cargarDatos() {
  const [e, a, o] = await Promise.all([GET('/equipos'), GET('/actas'), GET('/ordenes')]);
  const fallo = [e, a, o].find((r) => !r.ok);
  if (fallo) return { ok: false, error: fallo.error };
  cache = { equipos: e.datos, actas: a.datos, ordenes: o.datos };
  return { ok: true };
}

export const vaciarCache = () => { cache = { equipos: [], actas: [], ordenes: [] }; };

// Ejecuta una escritura y, si salió bien, refresca la copia local. Un fallo del servidor se devuelve como { ok: false, error, campo }.
async function escribir(peticion) {
  const r = await peticion;
  if (!r.ok) return { ok: false, error: r.error, campo: r.campo };
  await cargarDatos();
  return { ok: true, datos: r.datos };
}

// ---------- Equipos ----------

export const serieDuplicada = (serie, exceptoId = null) =>
  cache.equipos.some((e) => e.id !== exceptoId && e.serie.trim().toLowerCase() === serie.trim().toLowerCase());

export const historialEquipo = (equipoId) => ({
  actas: cache.actas.filter((a) => a.equipoId === equipoId || (a.accesorios ?? []).some((x) => x.equipoId === equipoId) || a.cambio?.retirado?.equipoId === equipoId),
  ordenes: cache.ordenes.filter((o) => o.equipoId === equipoId),
});

export async function guardarEquipo(id, datos) {
  const r = await escribir(id ? PUT(`/equipos/${id}`, datos) : POST('/equipos', datos));
  return r.ok ? { ok: true, equipo: r.datos } : r;
}

// Borrar de verdad pide el código de acceso del área de IT (el servidor lo valida).
const conCodigo = (codigo) => ({ cabeceras: { 'X-Codigo-IT': String(codigo ?? '').trim() } });

export const eliminarEquipo = (id, codigoIT) => escribir(DELETE(`/equipos/${id}`, conCodigo(codigoIT)));

// Qué se borraría junto con el registro (para el aviso de confirmación).
export async function impactoEliminacion(entidad, id) {
  const r = await GET(`/${entidad === 'equipo' ? 'equipos' : 'actas'}/${id}/impacto`);
  return r.ok ? { ok: true, impacto: r.datos } : { ok: false, error: r.error };
}

// Solicitudes de eliminación: el colaborador pide, el superadministrador decide.
export async function listarEliminaciones() {
  const r = await GET('/eliminaciones');
  return r.ok ? { ok: true, datos: r.datos } : { ok: false, error: r.error };
}
export async function solicitarEliminacion(entidad, entidadId, motivo) {
  const r = await POST('/eliminaciones', { entidad, entidadId, motivo });
  return r.ok ? { ok: true, solicitud: r.datos } : { ok: false, error: r.error };
}
// decision: 'aprobar' (borra de verdad) o 'rechazar'
export async function resolverEliminacion(id, decision, nota = '', codigoIT = '') {
  const r = await escribir(PATCH(`/eliminaciones/${id}`, { decision, nota }, conCodigo(codigoIT)));
  return r.ok ? { ok: true } : { ok: false, error: r.error };
}
export async function retirarEliminacion(id) {
  const r = await DELETE(`/eliminaciones/${id}`);
  return r.ok ? { ok: true } : { ok: false, error: r.error };
}

// ---------- Actas ----------

export async function registrarActa(datos) {
  const r = await escribir(POST('/actas', {
    tipo: datos.tipo, colaborador: datos.colaborador, cedula: datos.cedula, area: datos.area, cargo: datos.cargo,
    equipoId: datos.equipoId, hostname: datos.hostname ?? '', accesorios: datos.accesorios ?? [], obs: datos.obs, celular: datos.celular ?? '', correo: datos.correo ?? '',
  }));
  return r.ok ? { ok: true, acta: r.datos } : r;
}

// Cambio de accesorio sobre un acta ya firmada (el servidor comprueba todas las reglas).
export async function registrarCambio(datos) {
  const r = await escribir(POST('/actas/cambio', {
    actaOrigenId: datos.actaOrigenId, retiradoId: datos.retiradoId, nuevoId: datos.nuevoId,
    motivo: datos.motivo, destino: datos.destino, detalle: datos.detalle ?? '',
  }));
  return r.ok ? { ok: true, acta: r.datos } : r;
}

export const eliminarActa = (id, codigoIT) => escribir(DELETE(`/actas/${id}`, conCodigo(codigoIT)));

// Detalle del acta con la imagen de la firma (la lista no la trae porque pesa).
export async function detalleActa(id) {
  const r = await GET(`/actas/${id}`);
  return r.ok ? r.datos : actas.obtener(id);
}

// ---------- Firma por enlace ----------

export async function generarEnlaceFirma(id) {
  const r = await POST(`/actas/${id}/enlace`);
  return r.ok ? { ok: true, token: r.datos.token } : { ok: false, error: r.error };
}

export const guardarContacto = (id, { celular, correo }) => escribir(PATCH(`/actas/${id}/contacto`, { celular: celular.trim(), correo: correo.trim() }));

// Rutas públicas del colaborador: no llevan sesión.
export async function estadoEnlace(token) {
  const r = await GET(`/firma/${encodeURIComponent(token)}`, { publica: true });
  return r.ok ? r.datos.estado : 'invalido';
}

export async function abrirConCedula(token, cedula) {
  const r = await POST(`/firma/${encodeURIComponent(token)}/abrir`, { cedula }, { publica: true });
  if (r.ok) return { ok: true, ...r.datos };
  return { ok: false, error: r.error, bloqueado: Boolean(r.bloqueado), estado: r.enlace };
}

export async function firmarConToken(token, { firma, origen, cedula, evidencia, huella }) {
  const r = await POST(`/firma/${encodeURIComponent(token)}/firmar`, { cedula, firma, origen, evidencia, huella }, { publica: true });
  return r.ok ? { ok: true } : { ok: false, error: r.error, bloqueado: Boolean(r.bloqueado) };
}

export const verificarFirma = (id) => escribir(POST(`/actas/${id}/verificar`));
export const rechazarFirma = (id, _usuario, motivo) => escribir(POST(`/actas/${id}/rechazar`, { motivo: motivo.trim() }));

// ---------- Órdenes de mantenimiento ----------

export async function registrarOrden(datos) {
  const r = await escribir(POST('/ordenes', { equipoId: datos.equipoId, tipo: datos.tipo, desc: datos.desc }));
  return r.ok ? { ok: true, orden: r.datos } : r;
}

export const editarOrden = (id, datos) => escribir(PUT(`/ordenes/${id}`, { tipo: datos.tipo, desc: datos.desc }));
export const cambiarEstadoOrden = (id, estado) => escribir(PATCH(`/ordenes/${id}/estado`, { estado }));
export const eliminarOrden = (id) => escribir(DELETE(`/ordenes/${id}`));

// ---------- Documentos adjuntos (equipos y actas) ----------
// Se guardan en la base de datos; la lista trae solo los datos del archivo, el contenido se pide al descargar.

export async function listarDocumentos(entidad, id) {
  const r = await GET(`/documentos/${entidad}/${id}`);
  return r.ok ? { ok: true, documentos: r.datos } : { ok: false, error: r.error };
}

export async function subirDocumento(entidad, id, archivo) {
  const r = await subirArchivo(`/documentos/${entidad}/${id}`, archivo);
  return r.ok ? { ok: true, documento: r.datos } : { ok: false, error: r.error };
}

export async function descargarDocumento(doc) {
  const r = await bajarArchivo(`/documentos/${doc.id}`);
  if (!r.ok) return r;
  guardarBlob(r.blob, doc.nombre);
  return { ok: true };
}

// Contenido del documento para verlo en pantalla (sin guardarlo en el disco).
export async function obtenerDocumento(doc) {
  const r = await bajarArchivo(`/documentos/${doc.id}`);
  return r.ok ? { ok: true, blob: blobParaVer(r.blob, doc) } : r;
}

export async function eliminarDocumento(id) {
  const r = await DELETE(`/documentos/${id}`);
  return r.ok ? { ok: true } : { ok: false, error: r.error };
}

// ---------- Demo ----------

export const restablecerDemo = () => {};
