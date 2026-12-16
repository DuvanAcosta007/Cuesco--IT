import { consulta } from '../db.js';

// Registra una acción. "cliente" permite hacerlo dentro de una transacción.
export async function registrar({ usuario, accion, entidad, entidadId = null, detalle = {}, ip = null }, cliente = null) {
  const q = cliente ?? { query: consulta };
  await q.query(
    'INSERT INTO bitacora (usuario_id, usuario, accion, entidad, entidad_id, detalle, ip) VALUES ($1, $2, $3, $4, $5, $6, $7)',
    [usuario?.id ?? null, usuario?.nombre ?? 'colaborador (enlace de firma)', accion, entidad, entidadId, detalle, ip],
  );
}
