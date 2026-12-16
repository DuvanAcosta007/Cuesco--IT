import { after, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { CON_CODIGO, iniciar } from './ayudas.js';

let api, login, cerrar, token;
const base = { marca: 'Dell', modelo: 'Latitude', area: 'Sistemas', ram: '16 GB', almacenamiento: 'SSD 512 GB' };

describe('RAM y almacenamiento de los computadores', () => {
  before(async () => {
    ({ api, login, cerrar } = await iniciar());
    token = await login();
  });
  after(cerrar);

  test('una laptop guarda RAM y almacenamiento y aparecen en el acta', async () => {
    const { estado, cuerpo: e } = await api('POST', '/equipos', { ...base, tipo: 'Laptop', serie: 'ESP-1' }, token);
    assert.equal(estado, 201);
    assert.equal(e.ram, '16 GB');
    assert.equal(e.almacenamiento, 'SSD 512 GB');
    const { cuerpo: a } = await api('POST', '/actas', { tipo: 'Entrega', colaborador: 'Laura Pérez', cedula: '1098765432', area: 'Sistemas', cargo: 'Ingeniera', obs: '', equipoId: e.id }, token);
    assert.equal(a.ram, '16 GB');
    assert.equal(a.almacenamiento, 'SSD 512 GB');
    // Si luego se amplía el equipo, el acta conserva lo que se entregó.
    await api('PUT', `/equipos/${e.id}`, { ...base, tipo: 'Laptop', serie: 'ESP-1', ram: '32 GB', estado: 'Asignado' }, token);
    const actas = (await api('GET', '/actas', undefined, token)).cuerpo;
    assert.equal(actas.find((x) => x.id === a.id).ram, '16 GB');
    assert.equal((await api('GET', '/equipos', undefined, token)).cuerpo.find((x) => x.id === e.id).ram, '32 GB');
    await api('DELETE', `/equipos/${e.id}`, undefined, token, CON_CODIGO);
  });

  test('en equipos que no son computadores se ignoran, y son opcionales en los que sí', async () => {
    const mouse = (await api('POST', '/equipos', { ...base, tipo: 'Mouse', serie: 'ESP-2' }, token)).cuerpo;
    assert.equal(mouse.ram, '');
    assert.equal(mouse.almacenamiento, '');
    const pc = await api('POST', '/equipos', { marca: 'HP', modelo: 'ProDesk', area: 'Sistemas', tipo: 'PC de mesa', serie: 'ESP-3' }, token);
    assert.equal(pc.estado, 201);
    assert.equal(pc.cuerpo.ram, '');
    for (const id of [mouse.id, pc.cuerpo.id]) await api('DELETE', `/equipos/${id}`, undefined, token, CON_CODIGO);
  });
});
