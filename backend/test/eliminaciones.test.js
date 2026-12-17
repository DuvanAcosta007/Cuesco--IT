import { test, before, after, describe } from 'node:test';
import assert from 'node:assert/strict';
import { iniciar, pool, CODIGO_IT, CON_CODIGO, PNG } from './ayudas.js';

let api, cerrar, superT, colabT;
before(async () => { ({ api, cerrar } = await iniciar()); });
after(async () => { await cerrar(); });

const base = { marca: 'Genius', modelo: 'X1', area: 'Sistemas', obs: '' };
const acta = { hostname: 'EQ-TEST', tipo: 'Entrega', colaborador: 'Laura Pérez', cedula: '1098765432', area: 'Sistemas', cargo: 'Ingeniera', obs: '' };
const nuevoEquipo = async (tipo, serie) => (await api('POST', '/equipos', { ...base, tipo, serie }, superT)).cuerpo;

describe('Eliminar equipos y actas', () => {
  before(async () => {
    ({ cuerpo: { token: superT } } = await api('POST', '/auth/login', { identificador: 'admin', clave: 'admin123' }));
    // Un colaborador (rol admin) aprobado por el superadmin.
    await api('POST', '/auth/registro', { nombre: 'Colab Uno', cedula: '70000001', cargo: 'Analista', clave: 'Secreta1!', codigoIT: CODIGO_IT });
    const { rows } = await pool.query("SELECT id FROM usuarios WHERE cedula = '70000001'");
    await api('PATCH', `/usuarios/${rows[0].id}/estado`, { estado: 'activo' }, superT);
    ({ cuerpo: { token: colabT } } = await api('POST', '/auth/login', { identificador: '70000001', clave: 'Secreta1!' }));
    assert.ok(colabT);
  });

  test('un colaborador no puede eliminar directamente (403) y el registro sigue existiendo', async () => {
    const e = await nuevoEquipo('Mouse', 'DEL-1');
    assert.equal((await api('DELETE', `/equipos/${e.id}`, undefined, colabT)).estado, 403);
    assert.equal((await api('GET', '/equipos', undefined, colabT)).cuerpo.some((x) => x.id === e.id), true);
    const { cuerpo: a } = await api('POST', '/actas', { hostname: 'EQ-TEST', ...acta, equipoId: e.id }, superT);
    assert.equal((await api('DELETE', `/actas/${a.id}`, undefined, colabT)).estado, 403);
  });

  test('sin el código de acceso IT (o con uno malo) el superadmin tampoco puede borrar', async () => {
    const e = await nuevoEquipo('Mouse', 'DEL-COD');
    const sin = await api('DELETE', `/equipos/${e.id}`, undefined, superT);
    assert.equal(sin.estado, 403);
    assert.equal(sin.cuerpo.campo, 'codigoIT');
    assert.equal((await api('DELETE', `/equipos/${e.id}`, undefined, superT, { 'x-codigo-it': 'MALO' })).estado, 403);
    const { cuerpo: a } = await api('POST', '/actas', { hostname: 'EQ-TEST', ...acta, equipoId: e.id }, superT);
    assert.equal((await api('DELETE', `/actas/${a.id}`, undefined, superT)).estado, 403);
    assert.equal((await api('GET', '/equipos', undefined, superT)).cuerpo.some((x) => x.id === e.id), true);
    assert.equal((await api('DELETE', `/equipos/${e.id}`, undefined, superT, CON_CODIGO)).estado, 200);
  });

  test('el superadmin borra un equipo sin historial', async () => {
    const e = await nuevoEquipo('Mouse', 'DEL-2');
    const r = await api('DELETE', `/equipos/${e.id}`, undefined, superT, CON_CODIGO);
    assert.equal(r.estado, 200);
    assert.equal((await api('GET', '/equipos', undefined, superT)).cuerpo.some((x) => x.id === e.id), false);
  });

  test('el superadmin borra un equipo con actas, órdenes y documentos, y queda en la bitácora', async () => {
    const e = await nuevoEquipo('Laptop', 'DEL-3');
    const { cuerpo: a } = await api('POST', '/actas', { hostname: 'EQ-TEST', ...acta, equipoId: e.id }, superT);
    await api('POST', '/ordenes', { equipoId: e.id, tipo: 'Correctivo', desc: 'No enciende' }, superT);
    const impacto = (await api('GET', `/equipos/${e.id}/impacto`, undefined, superT)).cuerpo;
    assert.equal(impacto.actas, 1);
    assert.equal(impacto.ordenes, 1);
    const r = await api('DELETE', `/equipos/${e.id}`, undefined, superT, CON_CODIGO);
    assert.equal(r.estado, 200);
    assert.equal((await api('GET', '/actas', undefined, superT)).cuerpo.some((x) => x.id === a.id), false);
    const bit = (await api('GET', '/bitacora', undefined, superT)).cuerpo;
    const ev = bit.find((b) => b.accion === 'equipo_eliminado' && b.entidadId === e.id);
    assert.ok(ev);
    assert.equal(ev.detalle.actas, 1);
  });

  test('borrar un equipo que iba como accesorio solo lo quita de esa acta (el acta se conserva)', async () => {
    const pc = await nuevoEquipo('PC de mesa', 'DEL-PC');
    const tec = await nuevoEquipo('Teclado', 'DEL-TEC');
    const { cuerpo: a } = await api('POST', '/actas', { hostname: 'EQ-TEST', ...acta, equipoId: pc.id, accesorios: [tec.id] }, superT);
    assert.equal((await api('DELETE', `/equipos/${tec.id}`, undefined, superT, CON_CODIGO)).estado, 200);
    const det = (await api('GET', `/actas/${a.id}`, undefined, superT)).cuerpo;
    assert.equal(det.id, a.id);
    assert.deepEqual(det.accesorios, []);
  });

  test('el superadmin puede borrar un acta firmada y verificada', async () => {
    const e = await nuevoEquipo('Laptop', 'DEL-4');
    const { cuerpo: a } = await api('POST', '/actas', { hostname: 'EQ-TEST', ...acta, equipoId: e.id }, superT);
    await pool.query("UPDATE actas SET estado_firma = 'verificada', firma_imagen = $2 WHERE id = $1", [a.id, PNG]);
    assert.equal((await api('DELETE', `/actas/${a.id}`, undefined, superT, CON_CODIGO)).estado, 200);
    assert.equal((await api('GET', `/actas/${a.id}`, undefined, superT)).estado, 404);
  });

  describe('solicitudes', () => {
    test('el colaborador pide eliminar con motivo; sin motivo no se acepta; solo una pendiente por registro', async () => {
      const e = await nuevoEquipo('Teclado', 'SOL-1');
      assert.equal((await api('POST', '/eliminaciones', { entidad: 'equipo', entidadId: e.id, motivo: '' }, colabT)).estado, 400);
      const ok = await api('POST', '/eliminaciones', { entidad: 'equipo', entidadId: e.id, motivo: 'Registrado por error' }, colabT);
      assert.equal(ok.estado, 201);
      assert.equal(ok.cuerpo.estado, 'pendiente');
      assert.equal(ok.cuerpo.solicitadoPor, 'Colab Uno');
      assert.equal((await api('POST', '/eliminaciones', { entidad: 'equipo', entidadId: e.id, motivo: 'Otra vez' }, colabT)).estado, 409);
      assert.equal((await api('POST', '/eliminaciones', { entidad: 'equipo', entidadId: 999999, motivo: 'No existe' }, colabT)).estado, 404);
      // el equipo sigue ahí hasta que el superadmin decida
      assert.equal((await api('GET', '/equipos', undefined, superT)).cuerpo.some((x) => x.id === e.id), true);
    });

    test('el superadmin no necesita pedir permiso', async () => {
      const e = await nuevoEquipo('Teclado', 'SOL-2');
      assert.equal((await api('POST', '/eliminaciones', { entidad: 'equipo', entidadId: e.id, motivo: 'Prueba' }, superT)).estado, 400);
    });

    test('el colaborador no puede resolver y solo ve las suyas; el superadmin ve todas', async () => {
      const lista = (await api('GET', '/eliminaciones', undefined, superT)).cuerpo;
      const pendiente = lista.find((s) => s.estado === 'pendiente');
      assert.ok(pendiente);
      assert.equal((await api('PATCH', `/eliminaciones/${pendiente.id}`, { decision: 'aprobar' }, colabT)).estado, 403);
      const suyas = (await api('GET', '/eliminaciones', undefined, colabT)).cuerpo;
      assert.ok(suyas.every((s) => s.solicitadoPor === 'Colab Uno'));
    });

    test('aprobar sin el código de IT da 403 y la solicitud sigue pendiente', async () => {
      const e = await nuevoEquipo('Mouse', 'DEL-APR0');
      const { cuerpo: s } = await api('POST', '/eliminaciones', { entidad: 'equipo', entidadId: e.id, motivo: 'Duplicado' }, colabT);
      assert.equal((await api('PATCH', `/eliminaciones/${s.id}`, { decision: 'aprobar' }, superT)).estado, 403);
      assert.equal((await api('PATCH', `/eliminaciones/${s.id}`, { decision: 'aprobar' }, superT, { 'x-codigo-it': 'MALO' })).estado, 403);
      assert.equal((await api('PATCH', `/eliminaciones/${s.id}`, { decision: 'aprobar' }, superT, CON_CODIGO)).estado, 200);
    });

    test('al aprobar se elimina de verdad, y no se puede resolver dos veces', async () => {
      const e = await nuevoEquipo('Mouse', 'SOL-3');
      const s = (await api('POST', '/eliminaciones', { entidad: 'equipo', entidadId: e.id, motivo: 'Duplicado' }, colabT)).cuerpo;
      const r = await api('PATCH', `/eliminaciones/${s.id}`, { decision: 'aprobar' }, superT, CON_CODIGO);
      assert.equal(r.estado, 200);
      assert.equal(r.cuerpo.estado, 'aprobada');
      assert.equal((await api('GET', '/equipos', undefined, superT)).cuerpo.some((x) => x.id === e.id), false);
      assert.equal((await api('PATCH', `/eliminaciones/${s.id}`, { decision: 'rechazar' }, superT)).estado, 409);
    });

    test('al rechazar no se borra nada y queda la nota', async () => {
      const e = await nuevoEquipo('Mouse', 'SOL-4');
      const s = (await api('POST', '/eliminaciones', { entidad: 'equipo', entidadId: e.id, motivo: 'Ya no sirve' }, colabT)).cuerpo;
      const r = await api('PATCH', `/eliminaciones/${s.id}`, { decision: 'rechazar', nota: 'Aún lo usan' }, superT);
      assert.equal(r.cuerpo.estado, 'rechazada');
      assert.equal(r.cuerpo.nota, 'Aún lo usan');
      assert.equal((await api('GET', '/equipos', undefined, superT)).cuerpo.some((x) => x.id === e.id), true);
      // después de rechazada se puede volver a pedir
      assert.equal((await api('POST', '/eliminaciones', { entidad: 'equipo', entidadId: e.id, motivo: 'Insisto' }, colabT)).estado, 201);
    });

    test('aprobar la eliminación de un acta firmada funciona; el colaborador puede retirar la suya', async () => {
      const e = await nuevoEquipo('Laptop', 'SOL-5');
      const { cuerpo: a } = await api('POST', '/actas', { hostname: 'EQ-TEST', ...acta, equipoId: e.id }, superT);
      await pool.query("UPDATE actas SET estado_firma = 'verificada', firma_imagen = $2 WHERE id = $1", [a.id, PNG]);
      const s = (await api('POST', '/eliminaciones', { entidad: 'acta', entidadId: a.id, motivo: 'Acta repetida' }, colabT)).cuerpo;
      assert.equal((await api('PATCH', `/eliminaciones/${s.id}`, { decision: 'aprobar' }, superT, CON_CODIGO)).cuerpo.estado, 'aprobada');
      assert.equal((await api('GET', `/actas/${a.id}`, undefined, superT)).estado, 404);
      const e2 = await nuevoEquipo('Mouse', 'SOL-6');
      const s2 = (await api('POST', '/eliminaciones', { entidad: 'equipo', entidadId: e2.id, motivo: 'Me equivoqué' }, colabT)).cuerpo;
      assert.equal((await api('DELETE', `/eliminaciones/${s2.id}`, undefined, colabT)).estado, 200);
      const estado = (await api('GET', '/eliminaciones', undefined, colabT)).cuerpo.find((x) => x.id === s2.id).estado;
      assert.equal(estado, 'anulada');
    });

    test('si el superadmin borra directamente, las solicitudes pendientes de ese registro quedan anuladas', async () => {
      const e = await nuevoEquipo('Teclado', 'SOL-7');
      const s = (await api('POST', '/eliminaciones', { entidad: 'equipo', entidadId: e.id, motivo: 'Sobra' }, colabT)).cuerpo;
      await api('DELETE', `/equipos/${e.id}`, undefined, superT, CON_CODIGO);
      const lista = (await api('GET', '/eliminaciones', undefined, superT)).cuerpo;
      assert.equal(lista.find((x) => x.id === s.id).estado, 'anulada');
    });
  });
});
