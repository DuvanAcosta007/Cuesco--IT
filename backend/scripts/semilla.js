// Carga los datos de demostración (los mismos de la página). Solo si las tablas están vacías.
import bcrypt from 'bcryptjs';
import { fileURLToPath } from 'node:url';
import { pool } from '../src/db.js';

export async function sembrar({ clave = process.env.ADMIN_CLAVE_INICIAL ?? 'admin123', silencioso = false, forzar = false } = {}) {
  const log = (...a) => !silencioso && console.log(...a);
  const { rows } = await pool.query('SELECT (SELECT count(*) FROM usuarios) AS u, (SELECT count(*) FROM equipos) AS e');
  if (!forzar && (Number(rows[0].u) > 0 || Number(rows[0].e) > 0)) {
    log('Ya hay datos: no se cargó la semilla (usa forzar solo en pruebas).');
    return false;
  }
  const cliente = await pool.connect();
  try {
    await cliente.query('BEGIN');
    await cliente.query('TRUNCATE bitacora, solicitudes_eliminacion, documentos, firmas_historial, enlaces_firma, ordenes, actas, equipos, usuarios RESTART IDENTITY CASCADE');
    const hash = await bcrypt.hash(clave, 12);
    await cliente.query(
      "INSERT INTO usuarios (nombre, usuario, cedula, cargo, clave_hash, rol) VALUES ('Duvan Acosta', 'admin', '1000000000', 'Administrador de sistemas', $1, 'superadmin')", [hash]);

    await cliente.query(`
      INSERT INTO equipos (tipo, marca, modelo, serie, area, responsable, estado, fecha_ingreso, obs) VALUES
      ('Otro', 'Mettler Toledo', 'IND570',         'MT-IND570-0231', 'Báscula',        '',               'En mantenimiento', '2025-02-10', 'Báscula principal de recepción de fruto.'),
      ('Laptop',             'Dell',           'Latitude 5440',  'DL-5440-8841',   'Administración', 'Marcela Torres', 'Asignado',         '2025-06-18', ''),
      ('Impresora',          'Zebra',          'ZT411',          'ZB-ZT411-1190',  'Laboratorio',    '',               'Disponible',       '2024-11-05', 'Impresora de etiquetas de muestras.'),
      ('PC de mesa',   'HP',             'ProDesk 400 G9', 'HP-PD400-5521',  'Laboratorio',    'Andrés Gómez',   'Asignado',         '2025-03-22', ''),
      ('Teléfono',              'Motorola',       'DEP450',         'MT-DEP450-3302', 'Extracción',     '',               'Disponible',       '2024-08-14', ''),
      ('Otro',       'TP-Link',        'TL-SG1024',      'TP-SG1024-7710', 'Sistemas',       '',               'En mantenimiento', '2024-05-30', 'Switch del cuarto de comunicaciones.'),
      ('Tablet',             'Samsung',        'Galaxy Tab A9',  'SM-TABA9-4417',  'Calderas',       '',               'Disponible',       '2025-09-02', 'Para registro de rondas.'),
      ('Impresora',          'HP',             'LaserJet 1020',  'HP-LJ1020-0042', 'Almacén',        '',               'Dado de baja',     '2019-01-15', 'Dada de baja por obsolescencia.')`);

    // Teléfono y tablet llevan número de línea (es obligatorio para esos tipos).
    await cliente.query("UPDATE equipos SET telefono = '3105550142' WHERE serie = 'MT-DEP450-3302'");
    await cliente.query("UPDATE equipos SET telefono = '3105550187' WHERE serie = 'SM-TABA9-4417'");

    await cliente.query(`
      INSERT INTO actas (tipo, colaborador, cedula, area, cargo, equipo_id, dispositivo, modelo, serie, obs, tecnico_id, tecnico, fecha, estado_firma, fecha_firma, fecha_verificacion, verificada_por, verificada_por_nombre) VALUES
      ('Entrega', 'Marcela Torres', '1118567890', 'Administración', 'Auxiliar contable',     2, 'Laptop',           'Dell Latitude 5440', 'DL-5440-8841',  'Entrega con cargador y maletín.',  1, 'Duvan Acosta', '2026-11-12T15:30:00Z', 'verificada', '2026-11-12T16:00:00Z', '2026-11-12T16:10:00Z', 1, 'Duvan Acosta'),
      ('Entrega', 'Andrés Gómez',   '74321456',   'Laboratorio',    'Analista de laboratorio', 4, 'PC de mesa', 'HP ProDesk 400 G9',  'HP-PD400-5521', 'Incluye teclado y mouse.',         1, 'Duvan Acosta', '2026-11-20T14:05:00Z', 'pendiente', NULL, NULL, NULL, NULL)`);

    await cliente.query(`
      INSERT INTO ordenes (equipo_id, equipo, serie, tipo, area, descripcion, estado, fecha, fecha_cierre, tecnico_id, tecnico) VALUES
      (1, 'Otro Mettler Toledo IND570', 'MT-IND570-0231', 'Preventivo', 'Báscula',     'Calibración de celdas y limpieza de puertos RS232.',        'En proceso', '2026-11-25T13:00:00Z', NULL, 1, 'Duvan Acosta'),
      (3, 'Impresora Zebra ZT411',                    'ZB-ZT411-1190',  'Correctivo', 'Laboratorio', 'Cabezal térmico sin imprimir; se reemplazó y se calibró.',  'Cerrada',    '2026-11-10T16:20:00Z', '2026-11-11T14:00:00Z', 1, 'Duvan Acosta'),
      (6, 'Otro TP-Link TL-SG1024',           'TP-SG1024-7710', 'Preventivo', 'Sistemas',    'Revisión de puertos y actualización de firmware.',          'Abierta',    '2026-11-28T12:30:00Z', NULL, 1, 'Duvan Acosta')`);
    await cliente.query('COMMIT');
    log(`✔ semilla cargada. Usuario: admin · contraseña: ${clave}`);
    return true;
  } catch (e) {
    await cliente.query('ROLLBACK');
    throw e;
  } finally {
    cliente.release();
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  sembrar().then(() => pool.end()).catch((e) => { console.error(e.message); process.exit(1); });
}
