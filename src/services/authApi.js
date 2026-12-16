// Autenticación contra el backend. La contraseña viaja por HTTPS y se guarda con bcrypt en el servidor.
import { GET, PATCH, POST, token } from './api';
import { cargarDatos, vaciarCache } from './dataApi';

import { errorClave } from '../utils/clave';


export const errorConfirmacion = (clave, confirmar) =>
  clave === confirmar ? null : { confirmar: 'Las contraseñas no coinciden.' };

export async function iniciarSesion(identificador, clave) {
  const r = await POST('/auth/login', { identificador: identificador.trim(), clave }, { publica: true });
  if (!r.ok) return { ok: false, error: r.error };
  token.set(r.datos.token);
  const carga = await cargarDatos();
  if (!carga.ok) {
    token.clear();
    return { ok: false, error: carga.error };
  }
  return { ok: true, usuario: r.datos.usuario };
}

// La cuenta queda pendiente: el superadministrador debe aprobarla antes de que se pueda iniciar sesión.
export async function registrarUsuario({ nombre, cedula, cargo, clave }) {
  const eClave = errorClave(clave);
  if (eClave) return { ok: false, campo: 'clave', error: eClave };
  const r = await POST('/auth/registro', { nombre, cedula: cedula.trim(), cargo, clave }, { publica: true });
  return r.ok ? { ok: true, pendiente: true } : { ok: false, campo: r.campo, error: r.error };
}

// Mi cuenta: cambiar el usuario y/o la contraseña (siempre con la contraseña actual).
export async function actualizarCuenta({ claveActual, usuario, claveNueva }) {
  const eNueva = claveNueva === undefined ? null : errorClave(claveNueva);
  if (eNueva) return { ok: false, campo: 'claveNueva', error: eNueva };
  const cuerpo = { claveActual };
  if (usuario !== undefined) cuerpo.usuario = usuario.trim();
  if (claveNueva !== undefined) cuerpo.claveNueva = claveNueva;
  const r = await PATCH('/auth/cuenta', cuerpo);
  return r.ok ? { ok: true, usuario: r.datos.usuario } : { ok: false, campo: r.campo, error: r.error };
}

export async function restablecerClave(cedula, nuevaClave, codigoIT) {
  const eClave = errorClave(nuevaClave);
  if (eClave) return { ok: false, campo: 'clave', error: eClave };
  const r = await POST('/auth/restablecer', { cedula: cedula.trim(), clave: nuevaClave, codigoIT }, { publica: true });
  return r.ok ? { ok: true } : { ok: false, campo: r.campo, error: r.error };
}

// Al volver a abrir la pestaña: si el token sigue siendo válido se recupera el usuario y los datos.
export async function restaurarSesion() {
  if (!token.get()) return null;
  const r = await GET('/auth/yo');
  if (!r.ok) {
    token.clear();
    return null;
  }
  const carga = await cargarDatos();
  return carga.ok ? r.datos.usuario : null;
}

export function cerrarSesion() {
  token.clear();
  vaciarCache();
}
