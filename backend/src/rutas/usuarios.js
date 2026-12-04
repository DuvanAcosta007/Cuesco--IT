import { Router } from 'express';
import { z } from 'zod';
import { consulta } from '../db.js';
import { conflicto, noEncontrado } from '../errores.js';
import { registrar } from '../servicios/bitacora.js';
import { modeloBitacora, modeloUsuario } from '../servicios/modelos.js';
import { idSchema } from '../validacion.js';

export const rutasUsuarios = Router();
export const rutasBitacora = Router();

rutasUsuarios.get('/', async (_req, res) => {
  const { rows } = await consulta('SELECT * FROM usuarios ORDER BY nombre');
  res.json(rows.map((u) => ({ ...modeloUsuario(u), activo: u.activo })));
});

// Dar de baja a una persona que ya no trabaja en IT (no se borra: su historial queda).
rutasUsuarios.patch('/:id/activo', async (req, res) => {
  const id = idSchema.parse(req.params.id);
  const { activo } = z.object({ activo: z.boolean() }).parse(req.body);
  if (id === req.usuario.id && !activo) throw conflicto('No puedes desactivar tu propia cuenta.');
  const { rows } = await consulta('UPDATE usuarios SET activo = $2 WHERE id = $1 RETURNING *', [id, activo]);
  if (!rows[0]) throw noEncontrado('El usuario');
  await registrar({ usuario: req.usuario, accion: activo ? 'usuario_activado' : 'usuario_desactivado', entidad: 'usuario', entidadId: id, ip: req.ip });
  res.json({ ...modeloUsuario(rows[0]), activo: rows[0].activo });
});

rutasBitacora.get('/', async (req, res) => {
  const limite = Math.min(500, Math.max(1, Number(req.query.limite) || 100));
  const { rows } = await consulta('SELECT * FROM bitacora ORDER BY id DESC LIMIT $1', [limite]);
  res.json(rows.map(modeloBitacora));
});
