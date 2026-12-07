// Autenticación de demostración (sin servidor). Con backend, estas tres funciones
// pasan a ser llamadas a la API y el hash lo hace el servidor.
import { usuarios } from './dataLocal';
import { sha256 } from '../utils/hash';

const hashClave = (usuario, clave) => sha256(`${usuario.toLowerCase()}:${clave}`);
const MIN_CLAVE = 6;

// Comprobación común de Registro y Recuperar acceso. Devuelve los errores por campo, o null si coinciden.
export const errorConfirmacion = (clave, confirmar) =>
  clave === confirmar ? null : { confirmar: 'Las contraseñas no coinciden.' };

// Todos los usuarios son del área de IT y administran el sistema: no hay otros roles.
// En la demostración, «admin» hace de superadministrador (ve la pantalla de solicitudes, que aquí no tiene pendientes).
const sinClave = ({ id, nombre, usuario, cargo }) => ({ id, nombre, usuario, cargo, rol: usuario === 'admin' ? 'superadmin' : 'admin' });

const buscar = (identificador) => {
  const q = identificador.trim().toLowerCase();
  return usuarios.listar().find((u) => u.usuario.toLowerCase() === q || u.cedula === q) ?? null;
};

export function iniciarSesion(identificador, clave) {
  const u = buscar(identificador);
  if (!u || u.claveHash !== hashClave(u.usuario, clave)) {
    return { ok: false, error: 'Usuario o contraseña incorrectos.' };
  }
  return { ok: true, usuario: sinClave(u) };
}

export function registrarUsuario({ nombre, cedula, cargo, clave }) {
  if (!/^\d{5,12}$/.test(cedula.trim())) return { ok: false, campo: 'cedula', error: 'La cédula debe tener entre 5 y 12 dígitos.' };
  if (buscar(cedula)) return { ok: false, campo: 'cedula', error: 'Ya existe un usuario con esa cédula.' };
  if (clave.length < MIN_CLAVE) return { ok: false, campo: 'clave', error: `La contraseña debe tener mínimo ${MIN_CLAVE} caracteres.` };

  const usuario = cedula.trim();
  usuarios.crear({
    nombre: nombre.trim(),
    usuario,
    cedula: usuario,
    cargo: cargo.trim(),
    rol: 'admin',
    claveHash: hashClave(usuario, clave),
  });
  return { ok: true };
}

export function restablecerClave(cedula, nuevaClave) {
  const u = buscar(cedula);
  if (!u) return { ok: false, campo: 'cedula', error: 'No hay ningún usuario con esa cédula.' };
  if (nuevaClave.length < MIN_CLAVE) return { ok: false, campo: 'clave', error: `La contraseña debe tener mínimo ${MIN_CLAVE} caracteres.` };
  usuarios.actualizar(u.id, { claveHash: hashClave(u.usuario, nuevaClave) });
  return { ok: true };
}

export { MIN_CLAVE };

// En modo demostración no hay token que recuperar: la sesión vive en sessionStorage (ver utils/store.js).
export const restaurarSesion = () => null;
export const cerrarSesion = () => {};
