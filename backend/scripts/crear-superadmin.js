// Crea (o recupera) la cuenta del superadministrador. Sirve si te quedas sin acceso o borraste los usuarios.
//   npm run admin:crear -- <usuario> <contraseña> [cédula] [nombre completo]
// Si el usuario ya existe, le restablece la contraseña y lo deja activo y como superadministrador.
import bcrypt from 'bcryptjs';
import { fileURLToPath } from 'node:url';
import { pool } from '../src/db.js';
import { esClaveSegura, MENSAJE_CLAVE } from '../src/validacion.js';

export async function crearSuperadmin({ usuario, clave, cedula = '1000000000', nombre = 'Administrador' }) {
  if (!/^[A-Za-z0-9._-]{3,30}$/.test(usuario ?? '')) throw new Error('El usuario debe tener de 3 a 30 caracteres: letras, números, punto, guion o guion bajo.');
  if (!clave || !esClaveSegura(clave)) throw new Error(`La contraseña debe tener mínimo 6 caracteres. ${MENSAJE_CLAVE.replace('La contraseña debe incluir','Debe incluir')}`);
  const hash = await bcrypt.hash(clave, 12);
  const { rows } = await pool.query('SELECT id FROM usuarios WHERE usuario = $1 OR cedula = $2 ORDER BY id LIMIT 1', [usuario, cedula]);
  if (rows[0]) {
    await pool.query("UPDATE usuarios SET usuario = $2, clave_hash = $3, rol = 'superadmin', estado = 'activo', activo = TRUE WHERE id = $1", [rows[0].id, usuario, hash]);
    return 'actualizado';
  }
  await pool.query("INSERT INTO usuarios (nombre, usuario, cedula, cargo, clave_hash, rol, estado) VALUES ($1, $2, $3, 'Administrador de sistemas', $4, 'superadmin', 'activo')", [nombre, usuario, cedula, hash]);
  return 'creado';
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [usuario, clave, cedula, ...nombre] = process.argv.slice(2);
  crearSuperadmin({ usuario, clave, cedula: cedula || undefined, nombre: nombre.join(' ') || undefined })
    .then((r) => { console.log(`✔ Superadministrador ${r}: ${usuario}. Ya puedes iniciar sesión.`); return pool.end(); })
    .catch((e) => { console.error(`✖ ${e.message}`); console.error('Uso: npm run admin:crear -- <usuario> <contraseña> [cédula] [nombre completo]'); process.exit(1); });
}
