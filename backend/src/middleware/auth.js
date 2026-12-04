import jwt from 'jsonwebtoken';
import { config } from '../config.js';
import { consulta } from '../db.js';
import { ErrorApi } from '../errores.js';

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
  const { rows } = await consulta('SELECT id, nombre, usuario, cargo FROM usuarios WHERE id = $1 AND activo', [datos.sub]);
  if (!rows[0]) throw new ErrorApi(401, 'Tu sesión ya no es válida.');
  req.usuario = { ...rows[0], rol: 'admin' }; // todos los usuarios del área de IT son administradores
  next();
}
