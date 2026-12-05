import { Router } from 'express';
import { z } from 'zod';
import { consulta, transaccion } from '../db.js';
import { noEncontrado } from '../errores.js';
import { registrar } from '../servicios/bitacora.js';
import { modeloOrden } from '../servicios/modelos.js';
import { ESTADOS_ORDEN, TIPOS_ORDEN, idSchema, ordenSchema, texto } from '../validacion.js';

export const rutasOrdenes = Router();

// Cuando ya no quedan órdenes abiertas, el equipo vuelve a estar Asignado o Disponible.
async function liberarEquipo(c, equipoId) {
  if (!equipoId) return;
  const { rows } = await c.query('SELECT estado, responsable FROM equipos WHERE id = $1 FOR UPDATE', [equipoId]);
  if (!rows[0] || rows[0].estado !== 'En mantenimiento') return;
  const { rows: abiertas } = await c.query(`SELECT 1 FROM ordenes WHERE equipo_id = $1 AND estado <> 'Cerrada' LIMIT 1`, [equipoId]);
  if (abiertas.length) return;
  await c.query('UPDATE equipos SET estado = $2, actualizado_en = now() WHERE id = $1', [equipoId, rows[0].responsable ? 'Asignado' : 'Disponible']);
}

const ponerEnMantenimiento = (c, equipoId) =>
  c.query(`UPDATE equipos SET estado = 'En mantenimiento', actualizado_en = now() WHERE id = $1 AND estado <> 'Dado de baja'`, [equipoId]);

rutasOrdenes.get('/', async (_req, res) => {
  const { rows } = await consulta('SELECT * FROM ordenes ORDER BY fecha DESC, id DESC');
  res.json(rows.map(modeloOrden));
});

rutasOrdenes.post('/', async (req, res) => {
  const d = ordenSchema.parse(req.body);
  const orden = await transaccion(async (c) => {
    const { rows } = await c.query('SELECT * FROM equipos WHERE id = $1 FOR UPDATE', [d.equipoId]);
    const e = rows[0];
    if (!e) throw noEncontrado('El equipo seleccionado');
    const creada = await c.query(
      `INSERT INTO ordenes (equipo_id, equipo, serie, tipo, area, descripcion, tecnico_id, tecnico) VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING *`,
      [e.id, `${e.tipo} ${e.marca} ${e.modelo}`.trim(), e.serie, d.tipo, e.area, d.desc, req.usuario.id, req.usuario.nombre]);
    await ponerEnMantenimiento(c, e.id);
    await registrar({ usuario: req.usuario, accion: 'orden_creada', entidad: 'orden', entidadId: creada.rows[0].id, detalle: { equipoId: e.id, tipo: d.tipo }, ip: req.ip }, c);
    return creada.rows[0];
  });
  res.status(201).json(modeloOrden(orden));
});

rutasOrdenes.put('/:id', async (req, res) => {
  const id = idSchema.parse(req.params.id);
  const d = z.object({ tipo: z.enum(TIPOS_ORDEN, { error: 'Tipo de orden no válido.' }), desc: texto('Describe el trabajo.', 1000) }).parse(req.body);
  const { rows } = await consulta('UPDATE ordenes SET tipo = $2, descripcion = $3 WHERE id = $1 RETURNING *', [id, d.tipo, d.desc]);
  if (!rows[0]) throw noEncontrado('La orden');
  await registrar({ usuario: req.usuario, accion: 'orden_editada', entidad: 'orden', entidadId: id, ip: req.ip });
  res.json(modeloOrden(rows[0]));
});

rutasOrdenes.patch('/:id/estado', async (req, res) => {
  const id = idSchema.parse(req.params.id);
  const { estado } = z.object({ estado: z.enum(ESTADOS_ORDEN, { error: 'Estado no válido.' }) }).parse(req.body);
  const orden = await transaccion(async (c) => {
    const { rows } = await c.query(
      `UPDATE ordenes SET estado = $2, fecha_cierre = CASE WHEN $2 = 'Cerrada' THEN now() ELSE NULL END WHERE id = $1 RETURNING *`, [id, estado]);
    if (!rows[0]) throw noEncontrado('La orden');
    if (estado === 'Cerrada') await liberarEquipo(c, rows[0].equipo_id);
    else if (rows[0].equipo_id) await ponerEnMantenimiento(c, rows[0].equipo_id);
    await registrar({ usuario: req.usuario, accion: 'orden_estado', entidad: 'orden', entidadId: id, detalle: { estado }, ip: req.ip }, c);
    return rows[0];
  });
  res.json(modeloOrden(orden));
});

rutasOrdenes.delete('/:id', async (req, res) => {
  const id = idSchema.parse(req.params.id);
  await transaccion(async (c) => {
    const { rows } = await c.query('DELETE FROM ordenes WHERE id = $1 RETURNING equipo_id, estado', [id]);
    if (!rows[0]) throw noEncontrado('La orden');
    if (rows[0].estado !== 'Cerrada') await liberarEquipo(c, rows[0].equipo_id);
    await registrar({ usuario: req.usuario, accion: 'orden_eliminada', entidad: 'orden', entidadId: id, ip: req.ip }, c);
  });
  res.json({ ok: true });
});
