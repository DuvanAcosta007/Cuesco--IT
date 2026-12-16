// Aplica en orden las migraciones de db/migraciones que aún no se hayan aplicado.
import { readdir, readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { pool } from '../src/db.js';

const carpeta = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'db', 'migraciones');

export async function migrar({ silencioso = false } = {}) {
  const log = (...a) => !silencioso && console.log(...a);
  await pool.query('CREATE TABLE IF NOT EXISTS migraciones (nombre TEXT PRIMARY KEY, aplicada_en TIMESTAMPTZ NOT NULL DEFAULT now())');
  const hechas = new Set((await pool.query('SELECT nombre FROM migraciones')).rows.map((r) => r.nombre));
  const archivos = (await readdir(carpeta)).filter((f) => f.endsWith('.sql')).sort();
  let nuevas = 0;
  for (const archivo of archivos) {
    if (hechas.has(archivo)) continue;
    const sql = await readFile(path.join(carpeta, archivo), 'utf8');
    const cliente = await pool.connect();
    try {
      await cliente.query('BEGIN');
      await cliente.query(sql);
      await cliente.query('INSERT INTO migraciones (nombre) VALUES ($1)', [archivo]);
      await cliente.query('COMMIT');
      log(`✔ migración aplicada: ${archivo}`);
      nuevas += 1;
    } catch (e) {
      await cliente.query('ROLLBACK');
      throw new Error(`Falló la migración ${archivo}: ${e.message}`);
    } finally {
      cliente.release();
    }
  }
  if (!nuevas) log('La base de datos ya está al día.');
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  migrar().then(() => pool.end()).catch((e) => { console.error(e.message); process.exit(1); });
}
