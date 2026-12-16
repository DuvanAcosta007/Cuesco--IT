import jwt from 'jsonwebtoken';
import { config } from '../config.js';
import { consulta } from '../db.js';
import { ErrorApi } from '../errores.js';
import { iguales } from '../servicios/seguridad.js';

export const firmarToken = (usuario) =>
  jwt.sign({ sub: usuario.id }, config.jwtSecreto, { expiresIn: config.jwtDuracion });

// Exige "Authorization: Bearer <token>" y comprueba que el usuario siga activo.
export async function requiereSesion(req, _res, next) {
  const cabecera = req.headers.authorization ?? '';
  const token = cabecera.startsWith('Bearer ') ? cabecera.slice(7) : null;
  if (!token) throw new ErrorApi(401, 'Inicia sesión para continuar.');
  let datos;
  try {
    datos = jwt.verify(token, config.jwtSecreto);
  } catch {
    throw new ErrorApi(401, 'Tu sesión venció. Inicia sesión de nuevo.');
  }
  const { rows } = await consulta("SELECT id, nombre, usuario, cargo, rol FROM usuarios WHERE id = $1 AND activo AND estado = 'activo'", [datos.sub]);
  if (!rows[0]) throw new ErrorApi(401, 'Tu sesión ya no es válida.');
  req.usuario = rows[0]; // todos tienen el mismo acceso; solo el superadmin aprueba cuentas nuevas
  next();
}

// Para lo que solo puede hacer el superadministrador (aprobar cuentas, dar de baja).
export function soloSuperadmin(req, _res, next) {
  if (req.usuario?.rol !== 'superadmin') throw new ErrorApi(403, 'Solo el superadministrador puede hacer esto.');
  next();
}

// Acciones que borran datos de verdad piden además el código de acceso del área de IT, en la cabecera X-Codigo-IT.
export function exigirCodigoIT(req, _res, next) {
  const codigo = req.get('x-codigo-it');
  if (!codigo || !iguales(codigo.trim(), config.codigoIT)) {
    throw new ErrorApi(403, 'El código de acceso del área de IT no es correcto.', { campo: 'codigoIT' });
  }
  next();
}
