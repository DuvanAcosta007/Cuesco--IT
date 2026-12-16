import { Router } from 'express';
import { consulta } from '../db.js';
import { conflicto, noEncontrado } from '../errores.js';
import { registrar } from '../servicios/bitacora.js';
import { soloSuperadmin, exigirCodigoIT } from '../middleware/auth.js';
import { borrarEquipoConTransaccion, impactoEquipo } from '../servicios/eliminacion.js';
import { modeloActa, modeloEquipo, modeloOrden } from '../servicios/modelos.js';
import { COLUMNAS_ACTA } from './actas.js';
import { equipoSchema, idSchema } from '../validacion.js';

export const rutasEquipos = Router();

const duplicada = () => conflicto('Ya existe un equipo con ese número de serie.', { campo: 'serie' });

rutasEquipos.get('/', async (_req, res) => {
  const { rows } = await consulta('SELECT * FROM equipos ORDER BY id DESC');
  res.json(rows.map(modeloEquipo));
});

rutasEquipos.get('/:id/historial', async (req, res) => {
  const id = idSchema.parse(req.params.id);
  const { rows: eq } = await consulta('SELECT * FROM equipos WHERE id = $1', [id]);
  if (!eq[0]) throw noEncontrado('El equipo');
  const [actas, ordenes] = await Promise.all([
    consulta(`SELECT ${COLUMNAS_ACTA} FROM actas a WHERE equipo_id = $1 OR a.accesorios @> $2::jsonb ORDER BY fecha DESC`, [id, JSON.stringify([{ equipoId: id }])]),
    consulta('SELECT * FROM ordenes WHERE equipo_id = $1 ORDER BY fecha DESC', [id]),
  ]);
  res.json({ equipo: modeloEquipo(eq[0]), actas: actas.rows.map((a) => modeloActa(a)), ordenes: ordenes.rows.map(modeloOrden) });
});

rutasEquipos.post('/', async (req, res) => {
  const d = equipoSchema.parse(req.body);
  try {
    const { rows } = await consulta(
      `INSERT INTO equipos (tipo, marca, modelo, serie, area, responsable, estado, fecha_ingreso, obs, telefono, ram, almacenamiento)
       VALUES ($1, $2, $3, $4, $5, $6, $7, COALESCE($8::date, CURRENT_DATE), $9, $10, $11, $12) RETURNING *`,
      [d.tipo, d.marca, d.modelo, d.serie, d.area, d.responsable ?? '', d.estado, d.fechaIngreso ?? null, d.obs, d.telefono, d.ram, d.almacenamiento],
    );
    await registrar({ usuario: req.usuario, accion: 'equipo_creado', entidad: 'equipo', entidadId: rows[0].id, detalle: { serie: d.serie }, ip: req.ip });
    res.status(201).json(modeloEquipo(rows[0]));
  } catch (e) {
    if (e.code === '23505') throw duplicada();
    throw e;
  }
});

rutasEquipos.put('/:id', async (req, res) => {
  const id = idSchema.parse(req.params.id);
  const d = equipoSchema.parse(req.body);
  try {
    const { rows } = await consulta(
      `UPDATE equipos SET tipo = $2, marca = $3, modelo = $4, serie = $5, area = $6, estado = $7,
         responsable = COALESCE($8, responsable), fecha_ingreso = COALESCE($9::date, fecha_ingreso), obs = $10, telefono = $11, ram = $12, almacenamiento = $13, actualizado_en = now()
       WHERE id = $1 RETURNING *`,
      [id, d.tipo, d.marca, d.modelo, d.serie, d.area, d.estado, d.responsable ?? null, d.fechaIngreso ?? null, d.obs, d.telefono, d.ram, d.almacenamiento],
    );
    if (!rows[0]) throw noEncontrado('El equipo');
    await registrar({ usuario: req.usuario, accion: 'equipo_editado', entidad: 'equipo', entidadId: id, detalle: { estado: d.estado }, ip: req.ip });
    res.json(modeloEquipo(rows[0]));
  } catch (e) {
    if (e.code === '23505') throw duplicada();
    throw e;
  }
});

// Qué se borraría junto con el equipo (para el aviso de confirmación).
rutasEquipos.get('/:id/impacto', async (req, res) => {
  res.json(await impactoEquipo(idSchema.parse(req.params.id), { query: consulta }));
});

// Solo el superadministrador borra, y se lleva consigo las actas, órdenes y documentos del equipo.
// Los colaboradores piden la eliminación en /api/eliminaciones.
rutasEquipos.delete('/:id', soloSuperadmin, exigirCodigoIT, async (req, res) => {
  const impacto = await borrarEquipoConTransaccion(idSchema.parse(req.params.id), { usuario: req.usuario, ip: req.ip });
  res.json({ ok: true, impacto });
});
