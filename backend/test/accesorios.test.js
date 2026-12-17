import { test, before, after, describe } from 'node:test';
import assert from 'node:assert/strict';
import { CON_CODIGO, iniciar } from './ayudas.js';

let api, cerrar, token;
before(async () => { ({ api, cerrar } = await iniciar()); });
after(async () => { await cerrar(); });

const base = { marca: 'Genius', modelo: 'X1', area: 'Sistemas', obs: '' };
const acta = { hostname: 'EQ-TEST', tipo: 'Entrega', colaborador: 'Laura Pérez', cedula: '1098765432', area: 'Sistemas', cargo: 'Ingeniera', obs: '' };

describe('Accesorios en las actas', () => {
  let pc, teclado, mouse, monitor, tecladoOtro;
  before(async () => {
    ({ cuerpo: { token } } = await api('POST', '/auth/login', { identificador: 'admin', clave: 'admin123' }));
    const crear = async (tipo, serie) => (await api('POST', '/equipos', { ...base, tipo, serie }, token)).cuerpo;
    pc = await crear('PC de mesa', 'PC-ACC-1');
    teclado = await crear('Teclado', 'TEC-ACC-1');
    mouse = await crear('Mouse', 'MOU-ACC-1');
    monitor = await crear('Monitor', 'MON-ACC-1');
    tecladoOtro = await crear('Teclado', 'TEC-ACC-2');
  });

  test('una entrega con teclado y mouse asigna los tres equipos y guarda la foto de los accesorios', async () => {
    const r = await api('POST', '/actas', { hostname: 'EQ-TEST', ...acta, equipoId: pc.id, accesorios: [teclado.id, mouse.id] }, token);
    assert.equal(r.estado, 201);
    assert.deepEqual(r.cuerpo.accesorios.map((a) => [a.tipo, a.serie]), [['Teclado', 'TEC-ACC-1'], ['Mouse', 'MOU-ACC-1']]);
    const lista = (await api('GET', '/equipos', undefined, token)).cuerpo;
    for (const e of [pc, teclado, mouse]) {
      const act = lista.find((x) => x.id === e.id);
      assert.equal(act.estado, 'Asignado');
      assert.equal(act.responsable, 'Laura Pérez');
    }
    assert.equal(lista.find((x) => x.id === monitor.id).estado, 'Disponible');
  });

  test('el acta aparece en la hoja de vida de cada accesorio', async () => {
    const h = await api('GET', `/equipos/${teclado.id}/historial`, undefined, token);
    assert.equal(h.cuerpo.actas.length, 1);
    assert.equal((await api('GET', `/equipos/${tecladoOtro.id}/historial`, undefined, token)).cuerpo.actas.length, 0);
  });

  test('no permite un accesorio que ya está asignado, ni repetir el principal, ni uno que no existe', async () => {
    const ya = await api('POST', '/actas', { hostname: 'EQ-TEST', ...acta, equipoId: monitor.id, accesorios: [teclado.id] }, token);
    assert.equal(ya.estado, 409);
    assert.match(ya.cuerpo.error, /no está disponible/);
    assert.equal((await api('POST', '/actas', { hostname: 'EQ-TEST', ...acta, equipoId: monitor.id, accesorios: [monitor.id] }, token)).estado, 409);
    assert.equal((await api('POST', '/actas', { hostname: 'EQ-TEST', ...acta, equipoId: monitor.id, accesorios: [99999] }, token)).estado, 404);
    // nada quedó a medias
    assert.equal((await api('GET', '/equipos', undefined, token)).cuerpo.find((x) => x.id === monitor.id).estado, 'Disponible');
  });

  test('la devolución libera el equipo y sus accesorios', async () => {
    const r = await api('POST', '/actas', { hostname: 'EQ-TEST', ...acta, tipo: 'Devolución', equipoId: pc.id, accesorios: [teclado.id, mouse.id] }, token);
    assert.equal(r.estado, 201);
    const lista = (await api('GET', '/equipos', undefined, token)).cuerpo;
    for (const e of [pc, teclado, mouse]) {
      const act = lista.find((x) => x.id === e.id);
      assert.equal(act.estado, 'Disponible');
      assert.equal(act.responsable, '');
    }
    const sin = await api('POST', '/actas', { hostname: 'EQ-TEST', ...acta, tipo: 'Devolución', equipoId: pc.id, accesorios: [tecladoOtro.id] }, token);
    assert.equal(sin.estado, 409); // pc ya no está asignado... y el teclado tampoco
  });

  test('un acta sin accesorios sigue funcionando (lista vacía)', async () => {
    const r = await api('POST', '/actas', { hostname: 'EQ-TEST', ...acta, equipoId: monitor.id }, token);
    assert.equal(r.estado, 201);
    assert.deepEqual(r.cuerpo.accesorios, []);
  });
});
