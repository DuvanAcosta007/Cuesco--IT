import { test, before, after, describe } from 'node:test';
import assert from 'node:assert/strict';
import { iniciar, pool, CODIGO_IT, CON_CODIGO } from './ayudas.js';

let api, cerrar, superT;
before(async () => { ({ api, cerrar } = await iniciar()); });
after(async () => { await cerrar(); });

const crearColaborador = async (cedula, nombre) => {
  await api('POST', '/auth/registro', { nombre, cedula, cargo: 'Analista', clave: 'Secreta1!' });
  const { rows } = await pool.query('SELECT id FROM usuarios WHERE cedula = $1', [cedula]);
  await api('PATCH', `/usuarios/${rows[0].id}/estado`, { estado: 'activo' }, superT);
  return rows[0].id;
};
const entrar = async (id, clave) => (await api('POST', '/auth/login', { identificador: id, clave })).cuerpo?.token;

describe('Gestión de usuarios por el superadministrador', () => {
  before(async () => { superT = await entrar('admin', 'admin123'); });

  test('editar perfil: exige superadmin y código IT; valida y deja bitácora', async () => {
    const id = await crearColaborador('71000001', 'Pedro Gómez');
    const colabT = await entrar('71000001', 'Secreta1!');
    assert.equal((await api('PATCH', `/usuarios/${id}`, { cargo: 'Jefe' }, colabT, CON_CODIGO)).estado, 403);
    const sin = await api('PATCH', `/usuarios/${id}`, { cargo: 'Jefe' }, superT);
    assert.equal(sin.estado, 403);
    assert.equal(sin.cuerpo.campo, 'codigoIT');
    assert.equal((await api('PATCH', `/usuarios/${id}`, {}, superT, CON_CODIGO)).estado, 409);

    const ok = await api('PATCH', `/usuarios/${id}`, { nombre: 'Pedro A. Gómez', cargo: 'Jefe de planta' }, superT, CON_CODIGO);
    assert.equal(ok.estado, 200);
    assert.equal(ok.cuerpo.nombre, 'Pedro A. Gómez');
    assert.equal(ok.cuerpo.cargo, 'Jefe de planta');
    assert.equal(ok.cuerpo.cedula, '71000001');
    // cambiar solo el nombre no borra el cargo
    const soloNombre = await api('PATCH', `/usuarios/${id}`, { nombre: 'Pedro Gómez R.' }, superT, CON_CODIGO);
    assert.equal(soloNombre.cuerpo.cargo, 'Jefe de planta');
    const { rows } = await pool.query("SELECT detalle FROM bitacora WHERE accion = 'usuario_editado' AND entidad_id = $1 ORDER BY id", [id]);
    assert.equal(rows.length, 2);
    assert.deepEqual(rows[0].detalle.cambios.cargo, { antes: 'Analista', despues: 'Jefe de planta' });
  });

  test('cambiar la cédula arrastra el usuario si eran iguales, y no deja repetir cédula ni usuario', async () => {
    const id = await crearColaborador('71000002', 'Ana Ruiz');
    await crearColaborador('71000003', 'Luis Mora');
    const r = await api('PATCH', `/usuarios/${id}`, { cedula: '71000022' }, superT, CON_CODIGO);
    assert.equal(r.cuerpo.cedula, '71000022');
    assert.equal(r.cuerpo.usuario, '71000022');
    assert.ok(await entrar('71000022', 'Secreta1!'));
    assert.equal((await api('PATCH', `/usuarios/${id}`, { cedula: '71000003' }, superT, CON_CODIGO)).cuerpo.campo, 'cedula');
    assert.equal((await api('PATCH', `/usuarios/${id}`, { usuario: '71000003' }, superT, CON_CODIGO)).cuerpo.campo, 'usuario');
    assert.equal((await api('PATCH', `/usuarios/${id}`, { usuario: 'a b' }, superT, CON_CODIGO)).estado, 400);
    const u = await api('PATCH', `/usuarios/${id}`, { usuario: 'ana.ruiz' }, superT, CON_CODIGO);
    assert.equal(u.cuerpo.usuario, 'ana.ruiz');
  });

  test('el rol: no se cambia el propio y se puede ascender a otra persona', async () => {
    const id = await crearColaborador('71000004', 'Rosa Díaz');
    const { rows: yo } = await pool.query("SELECT id FROM usuarios WHERE usuario = 'admin'");
    assert.equal((await api('PATCH', `/usuarios/${yo[0].id}`, { rol: 'admin' }, superT, CON_CODIGO)).estado, 409);
    assert.equal((await api('PATCH', `/usuarios/${id}`, { rol: 'superadmin' }, superT, CON_CODIGO)).cuerpo.rol, 'superadmin');
    assert.equal((await api('PATCH', `/usuarios/${id}`, { rol: 'admin' }, superT, CON_CODIGO)).cuerpo.rol, 'admin');
    assert.equal((await api('PATCH', `/usuarios/${id}`, { rol: 'dios' }, superT, CON_CODIGO)).estado, 400);
  });

  test('contraseña temporal: entra con ella, queda marcada para cambiarla y deja de estar marcada al cambiarla', async () => {
    const id = await crearColaborador('71000005', 'Mario Vega');
    const sin = await api('POST', `/usuarios/${id}/clave`, { clave: 'Temporal1*' }, superT);
    assert.equal(sin.cuerpo.campo, 'codigoIT');
    assert.equal((await api('POST', `/usuarios/${id}/clave`, { clave: 'floja' }, superT, CON_CODIGO)).estado, 400);
    const { rows: yo } = await pool.query("SELECT id FROM usuarios WHERE usuario = 'admin'");
    assert.equal((await api('POST', `/usuarios/${yo[0].id}/clave`, { clave: 'Temporal1*' }, superT, CON_CODIGO)).estado, 409);

    assert.equal((await api('POST', `/usuarios/${id}/clave`, { clave: 'Temporal1*' }, superT, CON_CODIGO)).estado, 200);
    assert.equal(await entrar('71000005', 'Secreta1!'), undefined); // la anterior ya no sirve
    const login = await api('POST', '/auth/login', { identificador: '71000005', clave: 'Temporal1*' });
    assert.equal(login.estado, 200);
    assert.equal(login.cuerpo.usuario.debeCambiarClave, true);
    const t = login.cuerpo.token;
    // cambiar solo el usuario no quita la marca; cambiar la contraseña sí
    const u = await api('PATCH', '/auth/cuenta', { claveActual: 'Temporal1*', usuario: 'mario.vega' }, t);
    assert.equal(u.cuerpo.usuario.debeCambiarClave, true);
    const c = await api('PATCH', '/auth/cuenta', { claveActual: 'Temporal1*', claveNueva: 'Mia12345*' }, t);
    assert.equal(c.cuerpo.usuario.debeCambiarClave, false);
    assert.equal((await api('GET', '/auth/yo', undefined, t)).cuerpo.usuario.debeCambiarClave, false);
  });

  test('eliminar: pide código, no a sí mismo ni a superadmins, primero desactivar; conserva lo que cargó', async () => {
    const id = await crearColaborador('71000006', 'Elena Paz');
    const t = await entrar('71000006', 'Secreta1!');
    // la persona deja huella: un equipo, un acta y una orden a su nombre
    const eq = (await api('POST', '/equipos', { tipo: 'Mouse', marca: 'Genius', modelo: 'X1', serie: 'USR-1', area: 'Sistemas', obs: '' }, t)).cuerpo;
    const acta = (await api('POST', '/actas', { hostname: 'EQ-USR', tipo: 'Entrega', colaborador: 'Laura Pérez', cedula: '1098765432', area: 'Sistemas', cargo: 'Ing', obs: '', equipoId: eq.id }, t)).cuerpo;
    assert.ok(acta.id);

    const imp = await api('GET', `/usuarios/${id}/impacto`, undefined, superT);
    assert.equal(imp.cuerpo.actas, 1);
    assert.ok(imp.cuerpo.movimientos >= 2);
    assert.equal((await api('GET', `/usuarios/${id}/impacto`, undefined, t)).estado, 403);

    assert.equal((await api('DELETE', `/usuarios/${id}`, undefined, superT)).cuerpo.campo, 'codigoIT');
    assert.equal((await api('DELETE', `/usuarios/${id}`, undefined, superT, CON_CODIGO)).estado, 409); // sigue activa
    const { rows: yo } = await pool.query("SELECT id FROM usuarios WHERE usuario = 'admin'");
    assert.equal((await api('DELETE', `/usuarios/${yo[0].id}`, undefined, superT, CON_CODIGO)).estado, 409);

    assert.equal((await api('PATCH', `/usuarios/${id}/activo`, { activo: false }, superT)).estado, 200);
    assert.equal(await entrar('71000006', 'Secreta1!'), undefined);
    assert.equal((await api('DELETE', `/usuarios/${id}`, undefined, superT, CON_CODIGO)).estado, 200);
    assert.equal((await api('GET', '/usuarios', undefined, superT)).cuerpo.some((u) => u.id === id), false);
    assert.equal((await api('DELETE', `/usuarios/${id}`, undefined, superT, CON_CODIGO)).estado, 404);

    // lo que cargó sigue ahí, con su nombre
    assert.equal((await api('GET', '/equipos', undefined, superT)).cuerpo.some((e) => e.id === eq.id), true);
    const a = (await api('GET', `/actas/${acta.id}`, undefined, superT)).cuerpo;
    assert.equal(a.tecnico, 'Elena Paz');
    const { rows: b } = await pool.query("SELECT usuario FROM bitacora WHERE accion = 'equipo_creado' AND entidad_id = $1", [eq.id]);
    assert.ok(b.length === 0 || b[0].usuario === 'Elena Paz');
    const { rows: elim } = await pool.query("SELECT usuario, detalle FROM bitacora WHERE accion = 'usuario_eliminado' AND entidad_id = $1", [id]);
    assert.equal(elim[0].usuario, 'Duvan Acosta');
  });

  test('una cuenta pendiente o rechazada se puede eliminar directo; un superadmin no', async () => {
    await api('POST', '/auth/registro', { nombre: 'Pendiente Uno', cedula: '71000007', cargo: '', clave: 'Secreta1!' });
    const { rows } = await pool.query("SELECT id FROM usuarios WHERE cedula = '71000007'");
    assert.equal((await api('PATCH', `/usuarios/${rows[0].id}`, { cargo: 'x' }, superT, CON_CODIGO)).estado, 409); // pendiente: primero resolver
    assert.equal((await api('DELETE', `/usuarios/${rows[0].id}`, undefined, superT, CON_CODIGO)).estado, 200);
    const otro = await crearColaborador('71000008', 'Otro Super');
    await api('PATCH', `/usuarios/${otro}`, { rol: 'superadmin' }, superT, CON_CODIGO);
    await api('PATCH', `/usuarios/${otro}/activo`, { activo: false }, superT);
    assert.equal((await api('DELETE', `/usuarios/${otro}`, undefined, superT, CON_CODIGO)).estado, 409);
  });
});
