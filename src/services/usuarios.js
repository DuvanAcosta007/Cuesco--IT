// Usuarios y solicitudes de acceso. Con backend, el superadministrador aprueba o rechaza las cuentas nuevas;
// en modo demostración las cuentas se activan al instante (no hay quién las apruebe), así que no hay pendientes.
import { DELETE, GET, MODO_API, PATCH, POST } from './api';
import { errorClave } from '../utils/clave';
import { usuarios as locales } from './dataLocal';

export async function listarUsuarios() {
  if (MODO_API) {
    const r = await GET('/usuarios');
    return r.ok ? { ok: true, datos: r.datos } : { ok: false, error: r.error };
  }
  return {
    ok: true,
    datos: locales.listar().map((u) => ({ id: u.id, nombre: u.nombre, usuario: u.usuario, cedula: u.cedula, cargo: u.cargo, rol: u.usuario === 'admin' ? 'superadmin' : 'admin', estado: 'activo', activo: u.activo !== false, debeCambiarClave: u.debeCambiarClave === true })),
  };
}

// estado: 'activo' (aprobar) o 'rechazado'
export async function resolverSolicitud(id, estado) {
  if (!MODO_API) return { ok: false, error: 'En modo demostración no hay solicitudes que resolver.' };
  const r = await PATCH(`/usuarios/${id}/estado`, { estado });
  return r.ok ? { ok: true } : { ok: false, error: r.error };
}

// ---- Gestión de usuarios (superadministrador) ----
// Con servidor todo pide el código de acceso del área de IT; en la demostración se aplica en el navegador sin código.
const conCodigo = (codigo) => ({ cabeceras: { 'X-Codigo-IT': String(codigo ?? '').trim() } });
const resultado = (r) => (r.ok ? { ok: true, datos: r.datos } : { ok: false, error: r.error, campo: r.campo });
const SIN_CAMBIOS = { ok: true, datos: null };

export async function activarUsuario(id, activo) {
  if (MODO_API) return resultado(await PATCH(`/usuarios/${id}/activo`, { activo }));
  const u = locales.obtener(id);
  if (!u) return { ok: false, error: 'El usuario ya no existe.' };
  locales.actualizar(id, { activo });
  return SIN_CAMBIOS;
}

export async function impactoUsuario(id) {
  if (MODO_API) return resultado(await GET(`/usuarios/${id}/impacto`));
  return { ok: true, datos: { actas: 0, ordenes: 0, documentos: 0, movimientos: 0 } };
}

// datos: { nombre, cedula, cargo, usuario, rol } (solo lo que cambió)
export async function editarUsuario(id, datos, codigoIT) {
  if (MODO_API) return resultado(await PATCH(`/usuarios/${id}`, datos, conCodigo(codigoIT)));
  const todos = locales.listar();
  const u = todos.find((x) => x.id === id);
  if (!u) return { ok: false, error: 'El usuario ya no existe.' };
  for (const campo of ['cedula', 'usuario']) {
    if (datos[campo] !== undefined && todos.some((x) => x.id !== id && (x.usuario === datos[campo] || x.cedula === datos[campo]))) {
      return { ok: false, campo, error: campo === 'cedula' ? 'Ya hay otra persona con esa cédula.' : 'Ese nombre de usuario ya está en uso.' };
    }
  }
  // En la demostración la contraseña se guarda junto con el nombre de usuario, así que el usuario de otra persona no se cambia.
  if (datos.usuario !== undefined && datos.usuario !== u.usuario) return { ok: false, campo: 'usuario', error: 'En modo demostración no se puede cambiar el usuario de otra persona.' };
  const cambios = { ...datos };
  delete cambios.usuario;
  locales.actualizar(id, cambios);
  return SIN_CAMBIOS;
}

export async function asignarClaveTemporal(id, clave, codigoIT) {
  if (MODO_API) return resultado(await POST(`/usuarios/${id}/clave`, { clave }, conCodigo(codigoIT)));
  const problema = errorClave(clave);
  if (problema) return { ok: false, campo: 'clave', error: problema };
  const { asignarClaveDemo } = await import('./authLocal');
  asignarClaveDemo(id, clave);
  return SIN_CAMBIOS;
}

export async function eliminarUsuario(id, codigoIT) {
  if (MODO_API) return resultado(await DELETE(`/usuarios/${id}`, conCodigo(codigoIT)));
  const u = locales.obtener(id);
  if (u && u.activo !== false) return { ok: false, error: 'Primero desactiva la cuenta. Así se bloquea su acceso y, si hace falta, se puede reactivar.' };
  locales.eliminar(id);
  return SIN_CAMBIOS;
}

export const esSuperadmin = (usuario) => usuario?.rol === 'superadmin';
// Todos (administradores y superadministrador) tienen el mismo acceso; solo el superadmin aprueba cuentas.
export const esAdministrador = (usuario) => usuario?.rol === 'admin' || usuario?.rol === 'superadmin';
