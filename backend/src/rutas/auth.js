import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { config } from '../config.js';
import { consulta } from '../db.js';
import { ErrorApi } from '../errores.js';
import { firmarToken, requiereSesion } from '../middleware/auth.js';
import { iguales } from '../servicios/seguridad.js';
import { registrar } from '../servicios/bitacora.js';
import { modeloUsuario } from '../servicios/modelos.js';
import { cedulaSchema, claveSchema, texto, textoOpcional } from '../validacion.js';

export const rutasAuth = Router();

// Hash de relleno: así tardar lo mismo con un usuario que no existe evita adivinar quién tiene cuenta.
const HASH_RELLENO = bcrypt.hashSync('relleno-para-igualar-tiempos', 12);

const exigirCodigoIT = (codigo) => {
  if (!codigo || !iguales(codigo, config.codigoIT)) {
    throw new ErrorApi(403, 'El código de acceso del área de IT no es correcto.', { campo: 'codigoIT' });
  }
};

rutasAuth.post('/login', async (req, res) => {
  const { identificador, clave } = z.object({ identificador: texto('Escribe tu usuario o cédula.', 100), clave: z.string().min(1, 'Escribe tu contraseña.').max(100) }).parse(req.body);
  const { rows } = await consulta('SELECT * FROM usuarios WHERE (lower(usuario) = lower($1) OR cedula = $1) AND activo', [identificador]);
  const u = rows[0];
  const correcta = await bcrypt.compare(clave, u?.clave_hash ?? HASH_RELLENO);
  if (!u || !correcta) {
    await registrar({ usuario: { nombre: identificador }, accion: 'inicio_sesion_fallido', entidad: 'usuario', ip: req.ip });
    throw new ErrorApi(401, 'Usuario o contraseña incorrectos.');
  }
  await consulta('UPDATE usuarios SET ultimo_acceso = now() WHERE id = $1', [u.id]);
  await registrar({ usuario: u, accion: 'inicio_sesion', entidad: 'usuario', entidadId: u.id, ip: req.ip });
  res.json({ token: firmarToken(u), usuario: modeloUsuario(u) });
});

// Crear cuenta: solo quien conoce el código del área de IT puede hacerlo.
rutasAuth.post('/registro', async (req, res) => {
  const d = z.object({ nombre: texto('Escribe tu nombre completo.', 120), cedula: cedulaSchema, cargo: textoOpcional(120), clave: claveSchema, codigoIT: z.string().optional() }).parse(req.body);
  exigirCodigoIT(d.codigoIT);
  const { rows: existe } = await consulta('SELECT 1 FROM usuarios WHERE cedula = $1 OR lower(usuario) = lower($1)', [d.cedula]);
  if (existe.length) throw new ErrorApi(409, 'Ya existe un usuario con esa cédula.', { campo: 'cedula' });
  const hash = await bcrypt.hash(d.clave, 12);
  const { rows } = await consulta('INSERT INTO usuarios (nombre, usuario, cedula, cargo, clave_hash) VALUES ($1, $2, $2, $3, $4) RETURNING *', [d.nombre, d.cedula, d.cargo, hash]);
  await registrar({ usuario: rows[0], accion: 'usuario_creado', entidad: 'usuario', entidadId: rows[0].id, ip: req.ip });
  res.status(201).json({ ok: true });
});

rutasAuth.post('/restablecer', async (req, res) => {
  const d = z.object({ cedula: cedulaSchema, clave: claveSchema, codigoIT: z.string().optional() }).parse(req.body);
  exigirCodigoIT(d.codigoIT);
  const { rows } = await consulta('SELECT * FROM usuarios WHERE cedula = $1 AND activo', [d.cedula]);
  if (!rows[0]) throw new ErrorApi(404, 'No hay ningún usuario con esa cédula.', { campo: 'cedula' });
  await consulta('UPDATE usuarios SET clave_hash = $1 WHERE id = $2', [await bcrypt.hash(d.clave, 12), rows[0].id]);
  await registrar({ usuario: rows[0], accion: 'clave_restablecida', entidad: 'usuario', entidadId: rows[0].id, ip: req.ip });
  res.json({ ok: true });
});

rutasAuth.get('/yo', requiereSesion, async (req, res) => {
  const { rows } = await consulta('SELECT * FROM usuarios WHERE id = $1', [req.usuario.id]);
  res.json({ usuario: modeloUsuario(rows[0]) });
});
