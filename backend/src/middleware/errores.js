import { ZodError } from 'zod';
import { ErrorApi } from '../errores.js';

export function rutaNoEncontrada(_req, res) {
  res.status(404).json({ error: 'Ruta no encontrada.' });
}

// Express 5 envía aquí cualquier error lanzado en una ruta (también las asíncronas).
// eslint-disable-next-line no-unused-vars
export function manejarErrores(error, req, res, _next) {
  if (error instanceof ErrorApi) return res.status(error.estado).json({ error: error.message, ...error.extra });

  if (error instanceof ZodError) {
    const primero = error.issues[0];
    return res.status(400).json({ error: primero?.message ?? 'Datos no válidos.', campo: primero?.path?.[0], detalles: error.issues.map((i) => ({ campo: i.path.join('.'), mensaje: i.message })) });
  }
  if (error?.type === 'entity.too.large') return res.status(413).json({ error: 'El envío es demasiado grande.' });
  if (error?.type === 'entity.parse.failed') return res.status(400).json({ error: 'El cuerpo de la petición no es JSON válido.' });

  // Violaciones de restricciones de PostgreSQL
  if (error?.code === '23505') return res.status(409).json({ error: 'Ya existe un registro con ese valor.' });
  if (error?.code === '23503') return res.status(409).json({ error: 'No se puede completar: hay registros relacionados.' });

  console.error('[error]', req.method, req.originalUrl, error);
  res.status(500).json({ error: 'Error interno del servidor.' });
}
