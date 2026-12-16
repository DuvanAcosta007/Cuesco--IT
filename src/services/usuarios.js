// Usuarios y solicitudes de acceso. Con backend, el superadministrador aprueba o rechaza las cuentas nuevas;
// en modo demostración las cuentas se activan al instante (no hay quién las apruebe), así que no hay pendientes.
import { GET, MODO_API, PATCH } from './api';
import { usuarios as locales } from './dataLocal';

export async function listarUsuarios() {
  if (MODO_API) {
    const r = await GET('/usuarios');
    return r.ok ? { ok: true, datos: r.datos } : { ok: false, error: r.error };
  }
  return {
    ok: true,
    datos: locales.listar().map((u) => ({ id: u.id, nombre: u.nombre, usuario: u.usuario, cedula: u.cedula, cargo: u.cargo, rol: u.usuario === 'admin' ? 'superadmin' : 'admin', estado: 'activo', activo: true })),
  };
}

// estado: 'activo' (aprobar) o 'rechazado'
export async function resolverSolicitud(id, estado) {
  if (!MODO_API) return { ok: false, error: 'En modo demostración no hay solicitudes que resolver.' };
  const r = await PATCH(`/usuarios/${id}/estado`, { estado });
  return r.ok ? { ok: true } : { ok: false, error: r.error };
}

export const esSuperadmin = (usuario) => usuario?.rol === 'superadmin';
// Todos (administradores y superadministrador) tienen el mismo acceso; solo el superadmin aprueba cuentas.
export const esAdministrador = (usuario) => usuario?.rol === 'admin' || usuario?.rol === 'superadmin';
