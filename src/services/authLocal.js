// Autenticación de demostración (sin servidor). Con backend, estas tres funciones
// pasan a ser llamadas a la API y el hash lo hace el servidor.
import { usuarios } from './dataLocal';
import { sha256 } from '../utils/hash';
import { sesion } from '../utils/store';
import { errorClave } from '../utils/clave';

const hashClave = (usuario, clave) => sha256(`${usuario.toLowerCase()}:${clave}`);

// Comprobación común de Registro y Recuperar acceso. Devuelve los errores por campo, o null si coinciden.
export const errorConfirmacion = (clave, confirmar) =>
  clave === confirmar ? null : { confirmar: 'Las contraseñas no coinciden.' };

// Todos los usuarios son del área de IT y administran el sistema: no hay otros roles.
// En la demostración, «admin» hace de superadministrador (ve la pantalla de solicitudes, que aquí no tiene pendientes).
const sinClave = ({ id, nombre, usuario, cargo, cedula, debeCambiarClave }) => ({ id, nombre, usuario, cargo, cedula, rol: usuario === 'admin' ? 'superadmin' : 'admin', debeCambiarClave: debeCambiarClave === true });

const buscar = (identificador) => {
  const q = identificador.trim();
  return usuarios.listar().find((u) => u.usuario === q || u.cedula === q) ?? null;
};

export function iniciarSesion(identificador, clave) {
  const u = buscar(identificador);
  if (!u || u.claveHash !== hashClave(u.usuario, clave)) {
    return { ok: false, error: 'Usuario o contraseña incorrectos.' };
  }
  if (u.activo === false) return { ok: false, error: 'Usuario o contraseña incorrectos.' };
  return { ok: true, usuario: sinClave(u) };
}

export function registrarUsuario({ nombre, cedula, cargo, clave }) {
  if (!/^\d{5,12}$/.test(cedula.trim())) return { ok: false, campo: 'cedula', error: 'La cédula debe tener entre 5 y 12 dígitos.' };
  if (buscar(cedula)) return { ok: false, campo: 'cedula', error: 'Ya existe un usuario con esa cédula.' };
  const eClave = errorClave(clave);
  if (eClave) return { ok: false, campo: 'clave', error: eClave };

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

// Mi cuenta (demostración): la contraseña se guarda con el nombre de usuario, así que al cambiarlo se vuelve a calcular.
export function actualizarCuenta({ claveActual, usuario, claveNueva }) {
  const u = usuarios.obtener(sesion.get()?.id);
  if (!u || u.claveHash !== hashClave(u.usuario, claveActual)) return { ok: false, campo: 'claveActual', error: 'La contraseña actual no es correcta.' };
  const nombre = usuario === undefined ? u.usuario : usuario.trim();
  if (usuario !== undefined) {
    if (!/^[A-Za-z0-9._-]{3,30}$/.test(nombre)) return { ok: false, campo: 'usuario', error: 'Usa de 3 a 30 letras, números, punto, guion o guion bajo (sin espacios).' };
    const otro = usuarios.listar().some((x) => x.id !== u.id && (x.usuario === nombre || x.cedula === nombre));
    if (otro) return { ok: false, campo: 'usuario', error: 'Ese nombre de usuario ya está en uso.' };
  }
  const eNueva = claveNueva === undefined ? null : errorClave(claveNueva);
  if (eNueva) return { ok: false, campo: 'claveNueva', error: eNueva };
  usuarios.actualizar(u.id, { usuario: nombre, claveHash: hashClave(nombre, claveNueva ?? claveActual), ...(claveNueva ? { debeCambiarClave: false } : {}) });
  return { ok: true, usuario: sinClave({ ...u, usuario: nombre, ...(claveNueva ? { debeCambiarClave: false } : {}) }) };
}

// Contraseña temporal asignada por el superadministrador (demostración).
export function asignarClaveDemo(id, clave) {
  const u = usuarios.obtener(id);
  if (u) usuarios.actualizar(id, { claveHash: hashClave(u.usuario, clave), debeCambiarClave: true });
}

export function restablecerClave(cedula, nuevaClave) {
  const u = buscar(cedula);
  if (!u) return { ok: false, campo: 'cedula', error: 'No hay ningún usuario con esa cédula.' };
  const eClave = errorClave(nuevaClave);
  if (eClave) return { ok: false, campo: 'clave', error: eClave };
  usuarios.actualizar(u.id, { claveHash: hashClave(u.usuario, nuevaClave) });
  return { ok: true };
}


// En modo demostración no hay token que recuperar: la sesión vive en sessionStorage (ver utils/store.js).
export const restaurarSesion = () => null;
export const cerrarSesion = () => {};
