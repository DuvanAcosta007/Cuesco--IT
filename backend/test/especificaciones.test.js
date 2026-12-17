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

  test('una laptop guarda RAM y almacenamiento y aparecen en el acta', async () => {
    const { estado, cuerpo: e } = await api('POST', '/equipos', { ...base, tipo: 'Laptop', serie: 'ESP-1' }, token);
    assert.equal(estado, 201);
    assert.equal(e.ram, '16 GB');
    assert.equal(e.almacenamiento, 'SSD 512 GB');
    const { cuerpo: a } = await api('POST', '/actas', { hostname: 'EQ-TEST', tipo: 'Entrega', colaborador: 'Laura Pérez', cedula: '1098765432', area: 'Sistemas', cargo: 'Ingeniera', obs: '', equipoId: e.id }, token);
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

describe('Hostname de los computadores', () => {
  const dato = { tipo: 'Entrega', colaborador: 'Laura Pérez', cedula: '1098765432', area: 'Sistemas', cargo: 'Ingeniera', obs: '' };

  test('Laptop y PC exigen hostname; se guarda en mayúsculas y el equipo lo recuerda', async () => {
    const e = (await api('POST', '/equipos', { marca: 'HP', modelo: 'G9', area: 'Sistemas', tipo: 'Laptop', serie: 'HOST-1' }, token)).cuerpo;
    const sin = await api('POST', '/actas', { ...dato, equipoId: e.id }, token);
    assert.equal(sin.estado, 400);
    assert.equal(sin.cuerpo.campo, 'hostname');
    const mal = await api('POST', '/actas', { ...dato, equipoId: e.id, hostname: 'MI PC!' }, token);
    assert.equal(mal.estado, 400);
    const largo = await api('POST', '/actas', { ...dato, equipoId: e.id, hostname: 'A'.repeat(16) }, token);
    assert.equal(largo.estado, 400);
    const ok = await api('POST', '/actas', { ...dato, equipoId: e.id, hostname: 'astadmeeeman' }, token);
    assert.equal(ok.estado, 201);
    assert.equal(ok.cuerpo.hostname, 'ASTADMEEEMAN');
    assert.equal((await api('GET', '/equipos', undefined, token)).cuerpo.find((x) => x.id === e.id).hostname, 'ASTADMEEEMAN');
    // Devolución y nueva entrega con otro hostname: el acta vieja conserva el suyo y el equipo recuerda el nuevo.
    await api('POST', '/actas', { ...dato, tipo: 'Devolución', equipoId: e.id, hostname: 'ASTADMEEEMAN' }, token);
    const nueva = await api('POST', '/actas', { ...dato, colaborador: 'Otra Persona', equipoId: e.id, hostname: 'ANLGHUEEEMAN' }, token);
    assert.equal(nueva.cuerpo.hostname, 'ANLGHUEEEMAN');
    const actas = (await api('GET', '/actas', undefined, token)).cuerpo;
    assert.equal(actas.find((a) => a.id === ok.cuerpo.id).hostname, 'ASTADMEEEMAN');
    await api('DELETE', `/equipos/${e.id}`, undefined, token, CON_CODIGO);
  });

  test('los equipos que no son computadores no llevan hostname', async () => {
    const m = (await api('POST', '/equipos', { marca: 'Genius', modelo: 'K1', area: 'Sistemas', tipo: 'Mouse', serie: 'HOST-2' }, token)).cuerpo;
    const a = await api('POST', '/actas', { ...dato, equipoId: m.id, hostname: 'NO-APLICA' }, token);
    assert.equal(a.estado, 201);
    assert.equal(a.cuerpo.hostname, '');
    await api('DELETE', `/equipos/${m.id}`, undefined, token, CON_CODIGO);
  });
});

describe('Combo: laptop con teléfono y tablet en una sola acta', () => {
  const dato = { hostname: 'COOADMEEEMAN', tipo: 'Entrega', colaborador: 'Sherly Castro', cedula: '1126704307', area: 'Sistemas', cargo: 'Coordinadora', obs: '' };
  test('se entregan y se devuelven juntos, con la línea del teléfono en la foto del acta', async () => {
    const mk = async (extra) => (await api('POST', '/equipos', { marca: 'X', modelo: 'Y', area: 'Sistemas', ...extra }, token)).cuerpo;
    const laptop = await mk({ tipo: 'Laptop', serie: 'COMBO-L' });
    const tel = await mk({ tipo: 'Teléfono', serie: 'COMBO-T', telefono: '3001234567' });
    const tab = await mk({ tipo: 'Tablet', serie: 'COMBO-B', telefono: '3109876543' });
    const r = await api('POST', '/actas', { ...dato, equipoId: laptop.id, accesorios: [tel.id, tab.id] }, token);
    assert.equal(r.estado, 201);
    assert.deepEqual(r.cuerpo.accesorios.map((a) => a.tipo), ['Teléfono', 'Tablet']);
    assert.equal(r.cuerpo.accesorios[0].telefono, '3001234567');
    const equipos = (await api('GET', '/equipos', undefined, token)).cuerpo;
    for (const e of [laptop, tel, tab]) assert.equal(equipos.find((x) => x.id === e.id).estado, 'Asignado');
    // El teléfono muestra esa acta en su hoja de vida.
    const hoja = (await api('GET', `/equipos/${tel.id}/historial`, undefined, token)).cuerpo;
    assert.equal(hoja.actas.length, 1);
    const dev = await api('POST', '/actas', { ...dato, tipo: 'Devolución', equipoId: laptop.id, accesorios: [tel.id, tab.id] }, token);
    assert.equal(dev.estado, 201);
    const despues = (await api('GET', '/equipos', undefined, token)).cuerpo;
    for (const e of [laptop, tel, tab]) assert.equal(despues.find((x) => x.id === e.id).estado, 'Disponible');
    for (const e of [laptop, tel, tab]) await api('DELETE', `/equipos/${e.id}`, undefined, token, CON_CODIGO);
  });
});

after(() => cerrar());
