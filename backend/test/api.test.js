import { test, before, after, describe } from 'node:test';
import assert from 'node:assert/strict';
import { CODIGO_IT, iniciar, pool } from './ayudas.js';

let api, login, cerrar, token;
before(async () => { ({ api, login, cerrar } = await iniciar()); token = await login(); });
after(async () => { await cerrar(); });

describe('Seguridad y sesión', () => {
  test('la API protege todo lo que no es público', async () => {
    for (const ruta of ['/equipos', '/actas', '/ordenes', '/usuarios', '/bitacora']) {
      const r = await api('GET', ruta);
      assert.equal(r.estado, 401, ruta);
    }
    assert.equal((await api('GET', '/equipos', undefined, 'token.falso.aqui')).estado, 401);
  });

  test('salud responde sin sesión y revisa la base de datos', async () => {
    const r = await api('GET', '/salud');
    assert.equal(r.estado, 200);
    assert.equal(r.cuerpo.ok, true);
  });

  test('login correcto entrega token y usuario (sin la contraseña)', async () => {
    const r = await api('POST', '/auth/login', { identificador: 'admin', clave: 'admin123' });
    assert.equal(r.estado, 200);
    assert.equal(r.cuerpo.usuario.nombre, 'Duvan Acosta');
    assert.equal(r.cuerpo.usuario.rol, 'superadmin');
    assert.ok(!JSON.stringify(r.cuerpo).includes('clave'));
  });

  test('login también funciona con la cédula', async () => {
    assert.equal((await api('POST', '/auth/login', { identificador: '1000000000', clave: 'admin123' })).estado, 200);
  });

  test('login incorrecto da el mismo mensaje para usuario o clave erróneos', async () => {
    const a = await api('POST', '/auth/login', { identificador: 'admin', clave: 'mala' });
    const b = await api('POST', '/auth/login', { identificador: 'noexiste', clave: 'mala' });
    assert.equal(a.estado, 401);
    assert.equal(b.estado, 401);
    assert.equal(a.cuerpo.error, b.cuerpo.error);
  });

  test('una cuenta nueva queda pendiente y no entra hasta que el superadmin la apruebe', async () => {
    const datos = { nombre: 'Laura Pérez', cedula: '52111222', cargo: 'Soporte', clave: 'Secreta1!' };
    const ok = await api('POST', '/auth/registro', datos);
    assert.equal(ok.estado, 201);
    // contraseña correcta pero cuenta pendiente: se dice por qué
    const pendiente = await api('POST', '/auth/login', { identificador: '52111222', clave: 'Secreta1!' });
    assert.equal(pendiente.estado, 403);
    assert.equal(pendiente.cuerpo.codigo, 'cuenta_pendiente');
    // con contraseña equivocada no se revela el estado
    assert.equal((await api('POST', '/auth/login', { identificador: '52111222', clave: 'otra' })).estado, 401);
    // el superadmin la ve y la aprueba
    const lista = await api('GET', '/usuarios', undefined, token);
    const nueva = lista.cuerpo.find((u) => u.cedula === '52111222');
    assert.equal(nueva.estado, 'pendiente');
    assert.equal((await api('PATCH', `/usuarios/${nueva.id}/estado`, { estado: 'activo' }, token)).estado, 200);
    assert.equal((await api('POST', '/auth/login', { identificador: '52111222', clave: 'Secreta1!' })).estado, 200);
    // una solicitud ya resuelta no se vuelve a resolver
    assert.equal((await api('PATCH', `/usuarios/${nueva.id}/estado`, { estado: 'rechazado' }, token)).estado, 409);
  });

  test('solo el superadmin aprueba o rechaza; el rechazado no entra', async () => {
    await api('POST', '/auth/registro', { nombre: 'Rechazado Uno', cedula: '60000001', cargo: '', clave: 'Secreta1!' });
    const lista = (await api('GET', '/usuarios', undefined, token)).cuerpo;
    const r = lista.find((u) => u.cedula === '60000001');
    // un usuario normal (admin) no puede resolver solicitudes
    const normal = lista.find((u) => u.cedula === '52111222');
    const tokenNormal = await login('52111222', 'Secreta1!');
    assert.equal(normal.rol, 'admin');
    assert.equal((await api('PATCH', `/usuarios/${r.id}/estado`, { estado: 'activo' }, tokenNormal)).estado, 403);
    assert.equal((await api('PATCH', `/usuarios/${r.id}/activo`, { activo: false }, tokenNormal)).estado, 403);
    // el superadmin lo rechaza
    assert.equal((await api('PATCH', `/usuarios/${r.id}/estado`, { estado: 'rechazado' }, token)).estado, 200);
    const intento = await api('POST', '/auth/login', { identificador: '60000001', clave: 'Secreta1!' });
    assert.equal(intento.estado, 403);
    assert.equal(intento.cuerpo.codigo, 'cuenta_rechazada');
    // no se puede tocar la cuenta del superadmin
    const sa = lista.find((u) => u.rol === 'superadmin');
    assert.equal((await api('PATCH', `/usuarios/${sa.id}/estado`, { estado: 'rechazado' }, token)).estado, 409);
  });

  test('registro valida cédula, contraseña y duplicados', async () => {
    const base = { nombre: 'X', cargo: '' };
    assert.equal((await api('POST', '/auth/registro', { ...base, cedula: '12ab', clave: 'Secreta1!' })).cuerpo.campo, 'cedula');
    assert.equal((await api('POST', '/auth/registro', { ...base, cedula: '70000001', clave: '123' })).cuerpo.campo, 'clave');
    // La contraseña exige letras, números y un símbolo.
    for (const mala of ['abcdef', '123456', 'abc123', 'abcde@', '12345*', 'ab 12 c']) {
      assert.equal((await api('POST', '/auth/registro', { ...base, cedula: '70000001', clave: mala })).cuerpo.campo, 'clave', mala);
    }
    const dup = await api('POST', '/auth/registro', { ...base, cedula: '52111222', clave: 'Secreta1!' });
    assert.equal(dup.estado, 409);
    assert.equal(dup.cuerpo.campo, 'cedula');
  });

  test('restablecer contraseña exige el código de IT y una cédula existente', async () => {
    assert.equal((await api('POST', '/auth/restablecer', { cedula: '52111222', clave: 'Nueva123*' })).estado, 403);
    const noExiste = await api('POST', '/auth/restablecer', { cedula: '99999999', clave: 'Nueva123*', codigoIT: CODIGO_IT });
    assert.equal(noExiste.estado, 404);
    assert.equal((await api('POST', '/auth/restablecer', { cedula: '52111222', clave: 'Nueva123*', codigoIT: CODIGO_IT })).estado, 200);
    assert.equal((await api('POST', '/auth/login', { identificador: '52111222', clave: 'Secreta1!' })).estado, 401);
    assert.equal((await api('POST', '/auth/login', { identificador: '52111222', clave: 'Nueva123*' })).estado, 200);
  });

  test('mi cuenta: cambia usuario y contraseña pidiendo la contraseña actual', async () => {
    const t = await login('52111222', 'Nueva123*');
    // sin la contraseña actual correcta no se cambia nada
    const mala = await api('PATCH', '/auth/cuenta', { claveActual: 'equivocada', usuario: 'laura.perez' }, t);
    assert.equal(mala.estado, 403);
    assert.equal(mala.cuerpo.campo, 'claveActual');
    // validaciones del usuario
    assert.equal((await api('PATCH', '/auth/cuenta', { claveActual: 'Nueva123*', usuario: 'a b' }, t)).cuerpo.campo, 'usuario');
    assert.equal((await api('PATCH', '/auth/cuenta', { claveActual: 'Nueva123*', usuario: 'admin' }, t)).estado, 409);
    assert.equal((await api('PATCH', '/auth/cuenta', { claveActual: 'Nueva123*', usuario: '1000000000' }, t)).estado, 409); // cédula de otra persona
    assert.equal((await api('PATCH', '/auth/cuenta', { claveActual: 'Nueva123*' }, t)).estado, 400);
    assert.equal((await api('PATCH', '/auth/cuenta', { claveActual: 'Nueva123*', claveNueva: '123' }, t)).cuerpo.campo, 'claveNueva');
    assert.equal((await api('PATCH', '/auth/cuenta', { claveActual: 'Nueva123*', usuario: 'laura.perez' })).estado, 401);
    // cambio válido de usuario
    const ok = await api('PATCH', '/auth/cuenta', { claveActual: 'Nueva123*', usuario: 'laura.perez' }, t);
    assert.equal(ok.estado, 200);
    assert.equal(ok.cuerpo.usuario.usuario, 'laura.perez');
    assert.equal((await api('POST', '/auth/login', { identificador: 'laura.perez', clave: 'Nueva123*' })).estado, 200);
    assert.equal((await api('POST', '/auth/login', { identificador: 'LAURA.PEREZ', clave: 'Nueva123*' })).estado, 401); // el usuario distingue mayúsculas
    assert.equal((await api('POST', '/auth/login', { identificador: '52111222', clave: 'Nueva123*' })).estado, 200); // la cédula sigue sirviendo
    // cambio de contraseña
    assert.equal((await api('PATCH', '/auth/cuenta', { claveActual: 'Nueva123*', claveNueva: 'OtraClave9#' }, t)).estado, 200);
    assert.equal((await api('POST', '/auth/login', { identificador: 'laura.perez', clave: 'Nueva123*' })).estado, 401);
    assert.equal((await api('POST', '/auth/login', { identificador: 'laura.perez', clave: 'OtraClave9#' })).estado, 200);
    // queda en la bitácora
    const b = (await api('GET', '/bitacora?limite=500', undefined, token)).cuerpo.map((x) => x.accion);
    assert.ok(b.includes('usuario_cambiado') && b.includes('clave_cambiada'));
  });

  test('las contraseñas se guardan con bcrypt, nunca en claro', async () => {
    const { rows } = await pool.query("SELECT clave_hash FROM usuarios WHERE usuario = 'admin'");
    assert.match(rows[0].clave_hash, /^\$2[aby]\$12\$/);
    assert.ok(!rows[0].clave_hash.includes('admin123'));
  });

  test('un usuario desactivado ya no puede entrar ni usar su token', async () => {
    const t = await login('52111222', 'OtraClave9#');
    assert.equal((await api('GET', '/equipos', undefined, t)).estado, 200);
    const { rows } = await pool.query("SELECT id FROM usuarios WHERE cedula = '52111222'");
    assert.equal((await api('PATCH', `/usuarios/${rows[0].id}/activo`, { activo: false }, token)).estado, 200);
    assert.equal((await api('GET', '/equipos', undefined, t)).estado, 401);
    assert.equal((await api('POST', '/auth/login', { identificador: '52111222', clave: 'OtraClave9#' })).estado, 401);
    // no puede desactivarse a sí mismo
    assert.equal((await api('PATCH', '/usuarios/1/activo', { activo: false }, token)).estado, 409);
  });

  test('el límite de intentos frena la adivinación de contraseñas', async () => {
    const otro = await iniciar({ limitar: true, preparar: false }); // segunda instancia con límites, misma base
    let ultimo;
    for (let i = 0; i < 32; i += 1) ultimo = await otro.api('POST', '/auth/login', { identificador: 'admin', clave: 'mala' });
    assert.equal(ultimo.estado, 429);
    await otro.cerrar({ cerrarBase: false });
  });
});

describe('Equipos', () => {
  const nuevo = { tipo: 'Laptop', marca: 'Lenovo', modelo: 'ThinkPad E14', serie: 'LN-E14-2209', area: 'Sistemas', fechaIngreso: '2026-12-01', obs: 'Prueba' };

  test('lista los equipos de la semilla con el formato del frontend', async () => {
    const r = await api('GET', '/equipos', undefined, token);
    assert.equal(r.estado, 200);
    assert.equal(r.cuerpo.length, 8);
    const e = r.cuerpo.find((x) => x.serie === 'DL-5440-8841');
    assert.deepEqual(Object.keys(e).sort(), ['area', 'estado', 'fechaIngreso', 'id', 'marca', 'modelo', 'obs', 'responsable', 'serie', 'telefono', 'tipo']);
    assert.equal(e.fechaIngreso, '2025-06-18');
  });

  test('crea un equipo Disponible y lo deja en la bitácora', async () => {
    const r = await api('POST', '/equipos', nuevo, token);
    assert.equal(r.estado, 201);
    assert.equal(r.cuerpo.estado, 'Disponible');
    assert.equal(r.cuerpo.responsable, '');
    const b = await api('GET', '/bitacora?limite=5', undefined, token);
    assert.ok(b.cuerpo.some((x) => x.accion === 'equipo_creado' && x.usuario === 'Duvan Acosta'));
  });

  test('no permite series repetidas (sin importar mayúsculas ni espacios)', async () => {
    const r = await api('POST', '/equipos', { ...nuevo, serie: '  ln-e14-2209 ' }, token);
    assert.equal(r.estado, 409);
    assert.equal(r.cuerpo.campo, 'serie');
  });

  test('valida los campos obligatorios', async () => {
    const r = await api('POST', '/equipos', { ...nuevo, marca: '  ' }, token);
    assert.equal(r.estado, 400);
    assert.equal(r.cuerpo.campo, 'marca');
    assert.equal((await api('POST', '/equipos', { ...nuevo, serie: 'Z-1', estado: 'Roto' }, token)).estado, 400);
  });

  test('teléfono y tablet exigen el número de teléfono (10 dígitos); los demás tipos lo ignoran', async () => {
    const tel = { ...nuevo, tipo: 'Teléfono', marca: 'Xiaomi', modelo: 'Redmi 13', serie: 'TEL-001' };
    const sin = await api('POST', '/equipos', tel, token);
    assert.equal(sin.estado, 400);
    assert.equal(sin.cuerpo.campo, 'telefono');
    const corto = await api('POST', '/equipos', { ...tel, telefono: '31340' }, token);
    assert.equal(corto.estado, 400);
    assert.match(corto.cuerpo.error, /10 dígitos/);
    assert.equal((await api('POST', '/equipos', { ...tel, telefono: 'abc' }, token)).estado, 400);
    const ok = await api('POST', '/equipos', { ...tel, telefono: '+57 313 401 0142' }, token);
    assert.equal(ok.estado, 201);
    assert.equal(ok.cuerpo.telefono, '3134010142');
    const tablet = await api('POST', '/equipos', { ...tel, tipo: 'Tablet', modelo: 'Redmi Pad SE', serie: 'TAB-001', telefono: '(310) 555-0199' }, token);
    assert.equal(tablet.cuerpo.telefono, '3105550199');
    // un portátil no lleva teléfono: si llega, se descarta
    const laptop = await api('POST', '/equipos', { ...nuevo, serie: 'LP-TEL-1', telefono: '3134010142' }, token);
    assert.equal(laptop.estado, 201);
    assert.equal(laptop.cuerpo.telefono, '');
    // al cambiar un teléfono a otro tipo, el número se borra
    const cambio = await api('PUT', `/equipos/${ok.cuerpo.id}`, { ...tel, tipo: 'Mouse', telefono: '3134010142' }, token);
    assert.equal(cambio.cuerpo.telefono, '');
    for (const id of [ok.cuerpo.id, tablet.cuerpo.id, laptop.cuerpo.id]) await api('DELETE', `/equipos/${id}`, undefined, token);
  });

  test('edita un equipo y conserva el responsable si no se envía', async () => {
    const lista = (await api('GET', '/equipos', undefined, token)).cuerpo;
    const asignado = lista.find((x) => x.serie === 'HP-PD400-5521');
    const r = await api('PUT', `/equipos/${asignado.id}`, { ...nuevo, serie: asignado.serie, estado: 'Asignado', obs: 'Editado' }, token);
    assert.equal(r.estado, 200);
    assert.equal(r.cuerpo.responsable, 'Andrés Gómez');
    assert.equal(r.cuerpo.obs, 'Editado');
    assert.equal((await api('PUT', '/equipos/99999', nuevo, token)).estado, 404);
  });

  test('un equipo con historial no se borra; uno sin historial sí', async () => {
    const lista = (await api('GET', '/equipos', undefined, token)).cuerpo;
    const conHistorial = lista.find((x) => x.serie === 'DL-5440-8841');
    const r = await api('DELETE', `/equipos/${conHistorial.id}`, undefined, token);
    assert.equal(r.estado, 409);
    assert.match(r.cuerpo.error, /Dado de baja/);
    const libre = lista.find((x) => x.serie === 'LN-E14-2209');
    assert.equal((await api('DELETE', `/equipos/${libre.id}`, undefined, token)).estado, 200);
    assert.equal((await api('DELETE', `/equipos/${libre.id}`, undefined, token)).estado, 404);
  });

  test('la hoja de vida trae el equipo con sus actas y órdenes', async () => {
    const lista = (await api('GET', '/equipos', undefined, token)).cuerpo;
    const bascula = lista.find((x) => x.serie === 'MT-IND570-0231');
    const h = await api('GET', `/equipos/${bascula.id}/historial`, undefined, token);
    assert.equal(h.cuerpo.ordenes.length, 1);
    assert.equal(h.cuerpo.actas.length, 0);
  });

  test('rechaza ids que no son números y entradas con comillas (inyección SQL)', async () => {
    assert.equal((await api('GET', '/equipos/abc/historial', undefined, token)).estado, 400);
    const r = await api('POST', '/auth/login', { identificador: "' OR 1=1 --", clave: 'x' });
    assert.equal(r.estado, 401);
    const { rows } = await pool.query('SELECT count(*)::int AS n FROM equipos');
    assert.ok(rows[0].n >= 8);
  });
});

describe('Actas', () => {
  let equipoLibre;
  test('crea un acta de entrega: el equipo pasa a Asignado con su responsable', async () => {
    equipoLibre = (await api('GET', '/equipos', undefined, token)).cuerpo.find((x) => x.serie === 'ZB-ZT411-1190');
    const r = await api('POST', '/actas', { tipo: 'Entrega', colaborador: 'Laura Pérez', cedula: '52900100', area: 'Laboratorio', cargo: 'Analista', equipoId: equipoLibre.id, obs: 'Con estuche' }, token);
    assert.equal(r.estado, 201);
    assert.equal(r.cuerpo.estadoFirma, 'pendiente');
    assert.equal(r.cuerpo.firmada, false);
    assert.equal(r.cuerpo.tecnico, 'Duvan Acosta');
    assert.equal(r.cuerpo.serie, 'ZB-ZT411-1190'); // foto del equipo
    const e = (await api('GET', '/equipos', undefined, token)).cuerpo.find((x) => x.id === equipoLibre.id);
    assert.equal(e.estado, 'Asignado');
    assert.equal(e.responsable, 'Laura Pérez');
  });

  test('la devolución deja el equipo Disponible y sin responsable', async () => {
    const r = await api('POST', '/actas', { tipo: 'Devolución', colaborador: 'Laura Pérez', cedula: '52900100', area: 'Laboratorio', cargo: 'Analista', equipoId: equipoLibre.id }, token);
    assert.equal(r.estado, 201);
    const e = (await api('GET', '/equipos', undefined, token)).cuerpo.find((x) => x.id === equipoLibre.id);
    assert.equal(e.estado, 'Disponible');
    assert.equal(e.responsable, '');
  });

  test('no se hacen actas de un equipo dado de baja ni de uno inexistente', async () => {
    const baja = (await api('GET', '/equipos', undefined, token)).cuerpo.find((x) => x.estado === 'Dado de baja');
    const datos = { tipo: 'Entrega', colaborador: 'A B', cedula: '12345678', area: 'Sistemas' };
    assert.equal((await api('POST', '/actas', { ...datos, equipoId: baja.id }, token)).estado, 409);
    assert.equal((await api('POST', '/actas', { ...datos, equipoId: 99999 }, token)).estado, 404);
  });

  test('valida los datos del acta', async () => {
    const r = await api('POST', '/actas', { tipo: 'Regalo', colaborador: 'A', cedula: '123', area: 'X', equipoId: 1 }, token);
    assert.equal(r.estado, 400);
    const c = await api('POST', '/actas', { tipo: 'Entrega', colaborador: 'A B', cedula: '12345678', area: 'X', equipoId: 3, correo: 'no-es-correo' }, token);
    assert.equal(c.cuerpo.campo, 'correo');
  });

  test('la lista no trae la imagen de la firma pero el detalle sí (cuando existe)', async () => {
    const lista = (await api('GET', '/actas', undefined, token)).cuerpo;
    assert.ok(lista.every((a) => !('firma' in a)));
    const d = await api('GET', `/actas/${lista[0].id}`, undefined, token);
    assert.ok('firma' in d.cuerpo);
    assert.ok(Array.isArray(d.cuerpo.historialFirmas));
  });

  test('un acta verificada no se elimina; una pendiente sí', async () => {
    const lista = (await api('GET', '/actas', undefined, token)).cuerpo;
    const firmada = lista.find((a) => a.estadoFirma === 'verificada');
    assert.equal((await api('DELETE', `/actas/${firmada.id}`, undefined, token)).estado, 409);
    const pendiente = lista.find((a) => a.estadoFirma === 'pendiente' && a.colaborador === 'Laura Pérez');
    assert.equal((await api('DELETE', `/actas/${pendiente.id}`, undefined, token)).estado, 200);
  });

  test('guarda el contacto del colaborador para enviar el enlace', async () => {
    const acta = (await api('GET', '/actas', undefined, token)).cuerpo.find((a) => a.colaborador === 'Andrés Gómez');
    assert.equal((await api('PATCH', `/actas/${acta.id}/contacto`, { celular: '3001234567', correo: 'andres@estero.co' }, token)).estado, 200);
    const de = (await api('GET', `/actas/${acta.id}`, undefined, token)).cuerpo;
    assert.equal(de.celular, '3001234567');
    assert.equal((await api('PATCH', `/actas/${acta.id}/contacto`, { celular: '1', correo: 'malo' }, token)).estado, 400);
  });
});

describe('Órdenes de mantenimiento', () => {
  let orden, equipo;
  test('crea una orden: el equipo pasa a En mantenimiento', async () => {
    equipo = (await api('GET', '/equipos', undefined, token)).cuerpo.find((x) => x.serie === 'MT-DEP450-3302');
    const r = await api('POST', '/ordenes', { equipoId: equipo.id, tipo: 'Correctivo', desc: 'No enciende.' }, token);
    assert.equal(r.estado, 201);
    assert.equal(r.cuerpo.estado, 'Abierta');
    assert.equal(r.cuerpo.fechaCierre, null);
    orden = r.cuerpo;
    assert.equal((await api('GET', '/equipos', undefined, token)).cuerpo.find((x) => x.id === equipo.id).estado, 'En mantenimiento');
  });

  test('edita tipo y descripción', async () => {
    const r = await api('PUT', `/ordenes/${orden.id}`, { tipo: 'Preventivo', desc: 'Revisión general.' }, token);
    assert.equal(r.cuerpo.tipo, 'Preventivo');
    assert.equal(r.cuerpo.desc, 'Revisión general.');
  });

  test('en proceso mantiene el equipo en mantenimiento; cerrar lo libera y fija la fecha de cierre', async () => {
    const proceso = await api('PATCH', `/ordenes/${orden.id}/estado`, { estado: 'En proceso' }, token);
    assert.equal(proceso.cuerpo.fechaCierre, null);
    const cerrada = await api('PATCH', `/ordenes/${orden.id}/estado`, { estado: 'Cerrada' }, token);
    assert.ok(cerrada.cuerpo.fechaCierre);
    assert.equal((await api('GET', '/equipos', undefined, token)).cuerpo.find((x) => x.id === equipo.id).estado, 'Disponible');
    assert.equal((await api('PATCH', `/ordenes/${orden.id}/estado`, { estado: 'Rota' }, token)).estado, 400);
  });

  test('el equipo no se libera si aún tiene otra orden abierta', async () => {
    const a = (await api('POST', '/ordenes', { equipoId: equipo.id, tipo: 'Preventivo', desc: 'Uno' }, token)).cuerpo;
    const b = (await api('POST', '/ordenes', { equipoId: equipo.id, tipo: 'Correctivo', desc: 'Dos' }, token)).cuerpo;
    await api('PATCH', `/ordenes/${a.id}/estado`, { estado: 'Cerrada' }, token);
    assert.equal((await api('GET', '/equipos', undefined, token)).cuerpo.find((x) => x.id === equipo.id).estado, 'En mantenimiento');
    await api('DELETE', `/ordenes/${b.id}`, undefined, token);
    assert.equal((await api('GET', '/equipos', undefined, token)).cuerpo.find((x) => x.id === equipo.id).estado, 'Disponible');
  });

  test('un equipo dado de baja no vuelve a mantenimiento', async () => {
    const baja = (await api('GET', '/equipos', undefined, token)).cuerpo.find((x) => x.estado === 'Dado de baja');
    const r = await api('POST', '/ordenes', { equipoId: baja.id, tipo: 'Correctivo', desc: 'Intento' }, token);
    assert.equal(r.estado, 201);
    assert.equal((await api('GET', '/equipos', undefined, token)).cuerpo.find((x) => x.id === baja.id).estado, 'Dado de baja');
    // cerrar esa orden tampoco lo "revive"
    await api('PATCH', `/ordenes/${r.cuerpo.id}/estado`, { estado: 'Cerrada' }, token);
    assert.equal((await api('GET', '/equipos', undefined, token)).cuerpo.find((x) => x.id === baja.id).estado, 'Dado de baja');
  });

  test('valida datos y ordenes inexistentes', async () => {
    assert.equal((await api('POST', '/ordenes', { equipoId: 1, tipo: 'Otro', desc: 'x' }, token)).estado, 400);
    assert.equal((await api('POST', '/ordenes', { equipoId: 99999, tipo: 'Preventivo', desc: 'x' }, token)).estado, 404);
    assert.equal((await api('DELETE', '/ordenes/99999', undefined, token)).estado, 404);
  });
});

describe('Bitácora', () => {
  test('registra quién hizo cada acción', async () => {
    const r = await api('GET', '/bitacora?limite=500', undefined, token);
    const acciones = new Set(r.cuerpo.map((b) => b.accion));
    for (const a of ['inicio_sesion', 'inicio_sesion_fallido', 'equipo_creado', 'acta_creada', 'orden_creada', 'cuenta_solicitada', 'cuenta_aprobada', 'cuenta_rechazada']) assert.ok(acciones.has(a), a);
  });
});
