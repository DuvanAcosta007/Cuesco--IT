// Solicitudes de eliminación. Un colaborador pide borrar un equipo o un acta (con motivo); el superadministrador decide.
import { Router } from 'express';
import { z } from 'zod';
import { consulta, transaccion } from '../db.js';
import { conflicto, ErrorApi, noEncontrado } from '../errores.js';
import { registrar } from '../servicios/bitacora.js';
import { borrarActa, borrarEquipo, impactoActa, impactoEquipo } from '../servicios/eliminacion.js';
import { exigirCodigoIT, soloSuperadmin } from '../middleware/auth.js';
import { modeloSolicitud } from '../servicios/modelos.js';
import { idSchema, texto } from '../validacion.js';

export const rutasEliminaciones = Router();

const nuevaSchema = z.object({
  entidad: z.enum(['equipo', 'acta'], { error: 'Indica si es un equipo o un acta.' }),
  entidadId: idSchema,
  motivo: texto('Explica por qué quieres eliminarlo.', 300).refine((m) => m.length >= 5, 'Explica el motivo con un poco más de detalle.'),
});

// El superadministrador ve todas; cada colaborador ve solo las suyas.
rutasEliminaciones.get('/', async (req, res) => {
  const todas = req.usuario.rol === 'superadmin';
  const { rows } = await consulta(
    `SELECT * FROM solicitudes_eliminacion ${todas ? '' : 'WHERE solicitado_por_id = $1'} ORDER BY (estado = 'pendiente') DESC, solicitado_en DESC LIMIT 200`,
    todas ? [] : [req.usuario.id],
  );
  res.json(rows.map(modeloSolicitud));
});

rutasEliminaciones.post('/', async (req, res) => {
  if (req.usuario.rol === 'superadmin') throw new ErrorApi(400, 'Tú puedes eliminar directamente; no necesitas pedir permiso.');
  const d = nuevaSchema.parse(req.body);
  const q = { query: consulta };
  const impacto = d.entidad === 'equipo' ? await impactoEquipo(d.entidadId, q) : await impactoActa(d.entidadId, q);
  try {
    const { rows } = await consulta(
      'INSERT INTO solicitudes_eliminacion (entidad, entidad_id, descripcion, motivo, solicitado_por_id, solicitado_por) VALUES ($1, $2, $3, $4, $5, $6) RETURNING *',
      [d.entidad, d.entidadId, impacto.descripcion, d.motivo, req.usuario.id, req.usuario.nombre],
    );
    await registrar({ usuario: req.usuario, accion: 'eliminacion_solicitada', entidad: d.entidad, entidadId: d.entidadId, detalle: { motivo: d.motivo }, ip: req.ip });
    res.status(201).json(modeloSolicitud(rows[0]));
  } catch (e) {
    if (e.code === '23505') throw conflicto('Ya hay una solicitud pendiente para este registro.');
    throw e;
  }
});

// Aprobar borra de verdad (en la misma operación); rechazar solo deja la nota.
rutasEliminaciones.patch('/:id', soloSuperadmin, async (req, res) => {
  const id = idSchema.parse(req.params.id);
  const d = z.object({ decision: z.enum(['aprobar', 'rechazar']), nota: z.string().trim().max(300).default('') }).parse(req.body);
  // Aprobar borra de verdad: pide el código de IT (rechazar no).
  if (d.decision === 'aprobar') exigirCodigoIT(req, res, () => {});
  const resultado = await transaccion(async (c) => {
    const { rows } = await c.query('SELECT * FROM solicitudes_eliminacion WHERE id = $1 FOR UPDATE', [id]);
    const s = rows[0];
    if (!s) throw noEncontrado('La solicitud');
    if (s.estado !== 'pendiente') throw conflicto('Esta solicitud ya fue resuelta.');
    if (d.decision === 'aprobar') {
      const datos = { usuario: req.usuario, ip: req.ip, solicitudId: id };
      if (s.entidad === 'equipo') await borrarEquipo(s.entidad_id, datos, c);
      else await borrarActa(s.entidad_id, datos, c);
    }
    const { rows: nueva } = await c.query(
      'UPDATE solicitudes_eliminacion SET estado = $2, resuelto_por_id = $3, resuelto_por = $4, resuelto_en = now(), nota = $5 WHERE id = $1 RETURNING *',
      [id, d.decision === 'aprobar' ? 'aprobada' : 'rechazada', req.usuario.id, req.usuario.nombre, d.nota],
    );
    await registrar({
      usuario: req.usuario, accion: d.decision === 'aprobar' ? 'eliminacion_aprobada' : 'eliminacion_rechazada',
      entidad: s.entidad, entidadId: s.entidad_id, detalle: { solicitudId: id, solicitadoPor: s.solicitado_por, nota: d.nota }, ip: req.ip,
    }, c);
    return nueva[0];
  });
  res.json(modeloSolicitud(resultado));
});

// Quien la pidió puede retirarla mientras siga pendiente.
rutasEliminaciones.delete('/:id', async (req, res) => {
  const id = idSchema.parse(req.params.id);
  const { rows } = await consulta('SELECT * FROM solicitudes_eliminacion WHERE id = $1', [id]);
  const s = rows[0];
  if (!s) throw noEncontrado('La solicitud');
  if (s.solicitado_por_id !== req.usuario.id && req.usuario.rol !== 'superadmin') throw new ErrorApi(403, 'Solo quien la pidió puede retirarla.');
  if (s.estado !== 'pendiente') throw conflicto('Esta solicitud ya fue resuelta.');
  await consulta("UPDATE solicitudes_eliminacion SET estado = 'anulada', resuelto_en = now(), nota = 'Retirada por quien la pidió.' WHERE id = $1", [id]);
  res.json({ ok: true });
});
