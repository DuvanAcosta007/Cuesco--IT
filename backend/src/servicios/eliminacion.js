// Borrado de equipos y actas. Solo lo ejecuta el superadministrador (directamente o al aprobar una solicitud).
// Un equipo se borra junto con todo lo que depende de él: sus actas (con firmas y documentos), sus órdenes y sus documentos.
import { transaccion } from '../db.js';
import { noEncontrado } from '../errores.js';
import { registrar } from './bitacora.js';

const pad = (n) => String(n).padStart(4, '0');
export const codigoEquipo = (id) => `EQ-${pad(id)}`;
export const codigoActa = (id) => `ACT-${pad(id)}`;

const cuenta = async (q, sql, params) => Number((await q.query(sql, params)).rows[0].n);

// Qué se perdería al borrar: se muestra en el aviso antes de confirmar.
export async function impactoEquipo(id, q) {
  const { rows } = await q.query('SELECT id, tipo, marca, modelo, serie FROM equipos WHERE id = $1', [id]);
  if (!rows[0]) throw noEncontrado('El equipo');
  const accesorio = JSON.stringify([{ equipoId: id }]);
  return {
    existe: true,
    descripcion: `${codigoEquipo(id)} · ${rows[0].tipo} ${[rows[0].marca, rows[0].modelo].filter(Boolean).join(' ')} (serie ${rows[0].serie})`.replace(/\s+/g, ' '),
    actas: await cuenta(q, 'SELECT count(*) AS n FROM actas WHERE equipo_id = $1', [id]),
    actasFirmadas: await cuenta(q, "SELECT count(*) AS n FROM actas WHERE equipo_id = $1 AND estado_firma = 'verificada'", [id]),
    comoAccesorio: await cuenta(q, 'SELECT count(*) AS n FROM actas WHERE accesorios @> $1::jsonb', [accesorio]),
    ordenes: await cuenta(q, 'SELECT count(*) AS n FROM ordenes WHERE equipo_id = $1', [id]),
    documentos: await cuenta(q, 'SELECT count(*) AS n FROM documentos WHERE equipo_id = $1 OR acta_id IN (SELECT id FROM actas WHERE equipo_id = $1)', [id]),
  };
}

export async function impactoActa(id, q) {
  const { rows } = await q.query('SELECT id, tipo, colaborador, estado_firma FROM actas WHERE id = $1', [id]);
  if (!rows[0]) throw noEncontrado('El acta');
  return {
    existe: true,
    descripcion: `${codigoActa(id)} · ${rows[0].tipo} a ${rows[0].colaborador}`,
    firmada: rows[0].estado_firma === 'verificada',
    documentos: await cuenta(q, 'SELECT count(*) AS n FROM documentos WHERE acta_id = $1', [id]),
  };
}

const anularPendientes = (q, entidad, ids, excepto = null) =>
  q.query(
    "UPDATE solicitudes_eliminacion SET estado = 'anulada', resuelto_en = now(), nota = 'El registro ya fue eliminado.' WHERE estado = 'pendiente' AND entidad = $1 AND entidad_id = ANY($2::int[]) AND id IS DISTINCT FROM $3",
    [entidad, ids, excepto],
  );

// "q" es el cliente de una transacción abierta.
export async function borrarEquipo(id, { usuario, ip, solicitudId = null }, q) {
  await q.query('SELECT id FROM equipos WHERE id = $1 FOR UPDATE', [id]);
  const impacto = await impactoEquipo(id, q);
  const { rows: actas } = await q.query('SELECT id FROM actas WHERE equipo_id = $1', [id]);
  const idsActas = actas.map((a) => a.id);
  // Donde este equipo iba como accesorio de otra acta, solo se le quita de la lista (el acta de ese otro equipo se conserva).
  await q.query(
    `UPDATE actas SET accesorios = COALESCE((SELECT jsonb_agg(x) FROM jsonb_array_elements(accesorios) x WHERE (x->>'equipoId')::int <> $1), '[]'::jsonb)
      WHERE accesorios @> $2::jsonb`,
    [id, JSON.stringify([{ equipoId: id }])],
  );
  await q.query('DELETE FROM ordenes WHERE equipo_id = $1', [id]);
  await q.query('DELETE FROM actas WHERE equipo_id = $1', [id]); // enlaces, firmas y documentos del acta se van en cascada
  await q.query('DELETE FROM equipos WHERE id = $1', [id]);
  await anularPendientes(q, 'equipo', [id], solicitudId);
  if (idsActas.length) await anularPendientes(q, 'acta', idsActas, solicitudId);
  await registrar({
    usuario, accion: 'equipo_eliminado', entidad: 'equipo', entidadId: id, ip,
    detalle: { descripcion: impacto.descripcion, actas: impacto.actas, ordenes: impacto.ordenes, documentos: impacto.documentos, ...(solicitudId ? { solicitudId } : {}) },
  }, q);
  return impacto;
}

export async function borrarActa(id, { usuario, ip, solicitudId = null }, q) {
  await q.query('SELECT id FROM actas WHERE id = $1 FOR UPDATE', [id]);
  const impacto = await impactoActa(id, q);
  await q.query('DELETE FROM actas WHERE id = $1', [id]);
  await anularPendientes(q, 'acta', [id], solicitudId);
  await registrar({
    usuario, accion: 'acta_eliminada', entidad: 'acta', entidadId: id, ip,
    detalle: { descripcion: impacto.descripcion, firmada: impacto.firmada, documentos: impacto.documentos, ...(solicitudId ? { solicitudId } : {}) },
  }, q);
  return impacto;
}

export const borrarEquipoConTransaccion = (id, datos) => transaccion((c) => borrarEquipo(id, datos, c));
export const borrarActaConTransaccion = (id, datos) => transaccion((c) => borrarActa(id, datos, c));
