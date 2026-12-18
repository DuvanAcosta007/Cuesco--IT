import { Router } from 'express';
import { z } from 'zod';
import { consulta } from '../db.js';
import { conflicto, noEncontrado } from '../errores.js';
import { registrar } from '../servicios/bitacora.js';
import bcrypt from 'bcryptjs';
import { exigirCodigoIT, soloSuperadmin } from '../middleware/auth.js';
import { modeloBitacora, modeloUsuario } from '../servicios/modelos.js';
import { cedulaSchema, claveSchema, idSchema, texto, usuarioSchema } from '../validacion.js';

export const rutasUsuarios = Router();
export const rutasBitacora = Router();

rutasUsuarios.get('/', async (_req, res) => {
  const { rows } = await consulta('SELECT * FROM usuarios ORDER BY nombre');
  res.json(rows.map((u) => ({ ...modeloUsuario(u), activo: u.activo })));
});

// Aprobar o rechazar una cuenta nueva (solo el superadministrador).
rutasUsuarios.patch('/:id/estado', soloSuperadmin, async (req, res) => {
  const id = idSchema.parse(req.params.id);
  const { estado } = z.object({ estado: z.enum(['activo', 'rechazado']) }).parse(req.body);
  const { rows: actual } = await consulta('SELECT * FROM usuarios WHERE id = $1', [id]);
  if (!actual[0]) throw noEncontrado('El usuario');
  if (actual[0].rol === 'superadmin') throw conflicto('La cuenta del superadministrador no se puede cambiar.');
  if (actual[0].estado !== 'pendiente') throw conflicto('Esta solicitud ya fue resuelta.');
  const { rows } = await consulta('UPDATE usuarios SET estado = $2, aprobado_por = $3, aprobado_en = now() WHERE id = $1 RETURNING *', [id, estado, req.usuario.id]);
  await registrar({ usuario: req.usuario, accion: estado === 'activo' ? 'cuenta_aprobada' : 'cuenta_rechazada', entidad: 'usuario', entidadId: id, ip: req.ip });
  res.json({ ...modeloUsuario(rows[0]), activo: rows[0].activo });
});

// Dar de baja a una persona que ya no trabaja en IT (no se borra: su historial queda). Solo el superadministrador.
rutasUsuarios.patch('/:id/activo', soloSuperadmin, async (req, res) => {
  const id = idSchema.parse(req.params.id);
  const { activo } = z.object({ activo: z.boolean() }).parse(req.body);
  if (id === req.usuario.id && !activo) throw conflicto('No puedes desactivar tu propia cuenta.');
  const { rows } = await consulta('UPDATE usuarios SET activo = $2 WHERE id = $1 RETURNING *', [id, activo]);
  if (!rows[0]) throw noEncontrado('El usuario');
  await registrar({ usuario: req.usuario, accion: activo ? 'usuario_activado' : 'usuario_desactivado', entidad: 'usuario', entidadId: id, ip: req.ip });
  res.json({ ...modeloUsuario(rows[0]), activo: rows[0].activo });
});

const buscarUsuario = async (id) => {
  const { rows } = await consulta('SELECT * FROM usuarios WHERE id = $1', [id]);
  if (!rows[0]) throw noEncontrado('El usuario');
  return rows[0];
};
const publico = (u) => ({ ...modeloUsuario(u), activo: u.activo });

// Lo que esa persona hizo en el sistema (al eliminar su cuenta todo se conserva, solo se pierde el enlace a la cuenta).
rutasUsuarios.get('/:id/impacto', soloSuperadmin, async (req, res) => {
  const id = idSchema.parse(req.params.id);
  await buscarUsuario(id);
  const { rows } = await consulta(
    `SELECT (SELECT count(*)::int FROM actas WHERE tecnico_id = $1) AS actas,
            (SELECT count(*)::int FROM ordenes WHERE tecnico_id = $1) AS ordenes,
            (SELECT count(*)::int FROM documentos WHERE subido_por_id = $1) AS documentos,
            (SELECT count(*)::int FROM bitacora WHERE usuario_id = $1) AS movimientos`,
    [id],
  );
  res.json(rows[0]);
});

// Editar el perfil de otra persona (nombre, cédula, cargo, usuario, rol). Solo el superadministrador y con el código de IT.
const edicionSchema = z.object({
  nombre: texto('Escribe el nombre completo.', 120).optional(),
  cedula: cedulaSchema.optional(),
  cargo: z.string().trim().max(120, 'Máximo 120 caracteres.').optional(),
  usuario: usuarioSchema.optional(),
  rol: z.enum(['superadmin', 'admin']).optional(),
});

rutasUsuarios.patch('/:id', soloSuperadmin, exigirCodigoIT, async (req, res) => {
  const id = idSchema.parse(req.params.id);
  const d = edicionSchema.parse(req.body);
  if (Object.keys(d).length === 0) throw conflicto('No hay nada que cambiar.');
  const u = await buscarUsuario(id);
  if (u.estado === 'pendiente') throw conflicto('Primero aprueba o rechaza esta solicitud.');
  if (d.rol !== undefined && d.rol !== u.rol && id === req.usuario.id) throw conflicto('No puedes cambiar tu propio rol.');

  const cedula = d.cedula ?? u.cedula;
  // Las cuentas nuevas usan la cédula como usuario: si cambia la cédula y el usuario era la cédula, lo acompaña.
  const usuario = d.usuario ?? (d.cedula !== undefined && u.usuario === u.cedula ? d.cedula : u.usuario);
  for (const [campo, valor, mensaje] of [['cedula', cedula, 'Ya hay otra persona con esa cédula.'], ['usuario', usuario, 'Ese nombre de usuario ya está en uso.']]) {
    if (valor === u[campo]) continue;
    // Con la cédula o el usuario se inicia sesión: ninguno puede coincidir con el de otra persona.
    const { rows: choque } = await consulta('SELECT 1 FROM usuarios WHERE id <> $2 AND (usuario = $1 OR cedula = $1)', [valor, id]);
    if (choque.length) throw conflicto(mensaje, { campo });
  }
  const { rows } = await consulta(
    'UPDATE usuarios SET nombre = $2, cedula = $3, cargo = $4, usuario = $5, rol = $6 WHERE id = $1 RETURNING *',
    [id, d.nombre ?? u.nombre, cedula, d.cargo ?? u.cargo, usuario, d.rol ?? u.rol],
  );
  const antes = { nombre: u.nombre, cedula: u.cedula, cargo: u.cargo, usuario: u.usuario, rol: u.rol };
  const despues = { nombre: rows[0].nombre, cedula: rows[0].cedula, cargo: rows[0].cargo, usuario: rows[0].usuario, rol: rows[0].rol };
  const cambios = Object.keys(antes).filter((k) => antes[k] !== despues[k]);
  await registrar({ usuario: req.usuario, accion: 'usuario_editado', entidad: 'usuario', entidadId: id, detalle: { persona: u.nombre, cambios: Object.fromEntries(cambios.map((k) => [k, { antes: antes[k], despues: despues[k] }])) }, ip: req.ip });
  res.json(publico(rows[0]));
});

// Contraseña temporal para quien la perdió (o se fue sin dejarla): esa persona debe cambiarla al entrar.
rutasUsuarios.post('/:id/clave', soloSuperadmin, exigirCodigoIT, async (req, res) => {
  const id = idSchema.parse(req.params.id);
  const { clave } = z.object({ clave: claveSchema }).parse(req.body);
  if (id === req.usuario.id) throw conflicto('Tu propia contraseña se cambia en «Mi cuenta».');
  const u = await buscarUsuario(id);
  if (u.estado !== 'activo') throw conflicto('Esta cuenta aún no está aprobada.');
  const { rows } = await consulta('UPDATE usuarios SET clave_hash = $2, debe_cambiar_clave = true WHERE id = $1 RETURNING *', [id, await bcrypt.hash(clave, 12)]);
  await registrar({ usuario: req.usuario, accion: 'clave_temporal_asignada', entidad: 'usuario', entidadId: id, detalle: { persona: u.nombre }, ip: req.ip });
  res.json(publico(rows[0]));
});

// Eliminar la cuenta (no lo que esa persona cargó: actas, equipos, órdenes y documentos se conservan con su nombre).
// Una cuenta activa primero se desactiva.
rutasUsuarios.delete('/:id', soloSuperadmin, exigirCodigoIT, async (req, res) => {
  const id = idSchema.parse(req.params.id);
  if (id === req.usuario.id) throw conflicto('No puedes eliminar tu propia cuenta.');
  const u = await buscarUsuario(id);
  if (u.rol === 'superadmin') throw conflicto('La cuenta de un superadministrador no se puede eliminar.');
  if (u.estado === 'activo' && u.activo) throw conflicto('Primero desactiva la cuenta. Así se bloquea su acceso y, si hace falta, se puede reactivar.');
  await consulta('DELETE FROM usuarios WHERE id = $1', [id]);
  await registrar({ usuario: req.usuario, accion: 'usuario_eliminado', entidad: 'usuario', entidadId: id, detalle: { persona: u.nombre, cedula: u.cedula }, ip: req.ip });
  res.json({ ok: true });
});

rutasBitacora.get('/', async (req, res) => {
  const limite = Math.min(500, Math.max(1, Number(req.query.limite) || 100));
  const { rows } = await consulta('SELECT * FROM bitacora ORDER BY id DESC LIMIT $1', [limite]);
  res.json(rows.map(modeloBitacora));
});
