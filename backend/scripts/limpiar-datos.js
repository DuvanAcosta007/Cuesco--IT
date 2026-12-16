// Deja la base lista para información real: borra equipos, actas, firmas, documentos y órdenes de mantenimiento.
// NO borra los usuarios (conservas tu acceso). Los códigos (EQ-0001, AC-0001…) vuelven a empezar.
//   npm run datos:limpiar -- --confirmar            (conserva la bitácora de auditoría)
//   npm run datos:limpiar -- --confirmar --bitacora (borra también la bitácora)
import { fileURLToPath } from 'node:url';
import { pool } from '../src/db.js';

export async function limpiarDatos({ bitacora = false } = {}) {
  const tablas = ['solicitudes_eliminacion', 'documentos', 'enlaces_firma', 'firmas_historial', 'ordenes', 'actas', 'equipos', ...(bitacora ? ['bitacora'] : [])];
  await pool.query(`TRUNCATE ${tablas.join(', ')} RESTART IDENTITY CASCADE`);
  return tablas;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  if (!args.includes('--confirmar')) {
    console.error('✖ Esto borra TODOS los equipos, actas, firmas, documentos y órdenes de mantenimiento (los usuarios se conservan).');
    console.error('  Si estás seguro, ejecuta: npm run datos:limpiar -- --confirmar');
    process.exit(1);
  }
  limpiarDatos({ bitacora: args.includes('--bitacora') })
    .then(async (t) => {
      const { rows } = await pool.query('SELECT (SELECT count(*) FROM usuarios) AS u, (SELECT count(*) FROM equipos) AS e');
      console.log(`✔ Datos borrados (${t.join(', ')}). Usuarios conservados: ${rows[0].u}. Equipos: ${rows[0].e}.`);
      return pool.end();
    })
    .catch((e) => { console.error(`✖ ${e.message}`); process.exit(1); });
}
