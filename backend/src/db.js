import pg from 'pg';
import { config } from './config.js';

// DATE y NUMERIC se devuelven como texto (no como objetos Date) para no depender de la zona horaria del servidor.
pg.types.setTypeParser(1082, (v) => v);

export const pool = new pg.Pool({
  connectionString: config.baseDeDatos,
  ssl: config.ssl ? { rejectUnauthorized: false } : undefined,
  max: 10,
  idleTimeoutMillis: 30_000,
});

export const consulta = (texto, params) => pool.query(texto, params);

// Ejecuta varias consultas como una sola operación: o se guardan todas o ninguna.
export async function transaccion(fn) {
  const cliente = await pool.connect();
  try {
    await cliente.query('BEGIN');
    const resultado = await fn(cliente);
    await cliente.query('COMMIT');
    return resultado;
  } catch (error) {
    await cliente.query('ROLLBACK');
    throw error;
  } finally {
    cliente.release();
  }
}
