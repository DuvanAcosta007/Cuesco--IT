import { after, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { CON_CODIGO, iniciar, PNG } from './ayudas.js';

let api, login, cerrar, token;
const CEDULA = '1098765432';
const persona = { colaborador: 'Laura Pérez', cedula: CEDULA, area: 'Sistemas', cargo: 'Ingeniera', obs: '' };
const base = { marca: 'Genius', modelo: 'X', area: 'Sistemas' };
const equipo = async (tipo, serie, extra = {}) => (await api('POST', '/equipos', { ...base, tipo, serie, ...extra }, token)).cuerpo;
const estadoDe = async (id) => (await api('GET', '/equipos', undefined, token)).cuerpo.find((e) => e.id === id);

// Entrega una laptop con teclado y mouse y la deja firmada y verificada.
async function actaFirmada(sufijo, firmar = true) {
  const laptop = await equipo('Laptop', `CAM-L-${sufijo}`, { marca: 'HP', modelo: '245 G7' });
  const teclado = await equipo('Teclado', `CAM-T-${sufijo}`);
  const mouse = await equipo('Mouse', `CAM-M-${sufijo}`);
  const acta = (await api('POST', '/actas', { ...persona, tipo: 'Entrega', equipoId: laptop.id, hostname: `HOST-${sufijo}`, accesorios: [teclado.id, mouse.id] }, token)).cuerpo;
  if (firmar) {
    const { token: t } = (await api('POST', `/actas/${acta.id}/enlace`, undefined, token)).cuerpo;
    const f = await api('POST', `/firma/${t}/firmar`, { cedula: CEDULA, firma: PNG, origen: 'dibujada', evidencia: { trazos: 3 }, huella: 'a'.repeat(64) });
    assert.equal(f.estado, 201);
    assert.equal((await api('POST', `/actas/${acta.id}/verificar`, undefined, token)).estado, 200);
  }
  return { laptop, teclado, mouse, acta };
}

const cambio = (o) => api('POST', '/actas/cambio', { motivo: 'Se dañó', destino: 'Dado de baja', detalle: '', ...o }, token);

describe('Acta de cambio de accesorio', () => {
  before(async () => {
    ({ api, login, cerrar } = await iniciar());
    token = await login();
  });
  after(() => cerrar());

  test('cambia el teclado: acta nueva ligada, accesorio nuevo asignado y el retirado al destino elegido', async () => {
    const { acta, teclado, laptop } = await actaFirmada('A');
    const nuevo = await equipo('Teclado', 'CAM-T-A2', { marca: 'Logitech', modelo: 'K120' });
    const r = await cambio({ actaOrigenId: acta.id, retiradoId: teclado.id, nuevoId: nuevo.id, motivo: 'No le gustó o no le sirve', destino: 'Disponible', detalle: 'Teclas duras' });
    assert.equal(r.estado, 201);
    const c = r.cuerpo;
    assert.equal(c.tipo, 'Cambio de accesorio');
    assert.equal(c.actaOrigenId, acta.id);
    assert.equal(c.colaborador, 'Laura Pérez');
    assert.equal(c.cedula, CEDULA);
    assert.equal(c.hostname, 'HOST-A');
    assert.equal(c.serie, laptop.serie);
    assert.equal(c.estadoFirma, 'pendiente');
    assert.deepEqual(c.accesorios.map((a) => a.serie), ['CAM-T-A2']);
    assert.equal(c.cambio.retirado.serie, 'CAM-T-A');
    assert.equal(c.cambio.nuevo.serie, 'CAM-T-A2');
    assert.equal(c.cambio.motivo, 'No le gustó o no le sirve');
    assert.equal(c.cambio.destino, 'Disponible');
    assert.equal(c.cambio.detalle, 'Teclas duras');
    // equipos
    const n = await estadoDe(nuevo.id);
    assert.equal(n.estado, 'Asignado');
    assert.equal(n.responsable, 'Laura Pérez');
    const v = await estadoDe(teclado.id);
    assert.equal(v.estado, 'Disponible');
    assert.equal(v.responsable, '');
    // el acta original no cambia
    const lista = (await api('GET', '/actas', undefined, token)).cuerpo;
    const orig = lista.find((a) => a.id === acta.id);
    assert.equal(orig.estadoFirma, 'verificada');
    assert.deepEqual(orig.accesorios.map((a) => a.serie), ['CAM-T-A', 'CAM-M-A']);
    assert.equal(orig.actaOrigenId, null);
    // el teclado nuevo ahora se puede cambiar otra vez usando la misma acta original; el retirado ya no
    const otro = await equipo('Teclado', 'CAM-T-A3');
    assert.equal((await cambio({ actaOrigenId: acta.id, retiradoId: teclado.id, nuevoId: otro.id })).estado, 409);
    const de2 = await cambio({ actaOrigenId: acta.id, retiradoId: nuevo.id, nuevoId: otro.id, destino: 'En mantenimiento' });
    assert.equal(de2.estado, 201);
    assert.equal((await estadoDe(nuevo.id)).estado, 'En mantenimiento');
    assert.equal(de2.cuerpo.actaOrigenId, acta.id);
  });

  test('"Se dañó" con destino "Dado de baja"; el equipo dado de baja ya no se asigna', async () => {
    const { acta, mouse } = await actaFirmada('B');
    const nuevo = await equipo('Mouse', 'CAM-M-B2');
    const r = await cambio({ actaOrigenId: acta.id, retiradoId: mouse.id, nuevoId: nuevo.id });
    assert.equal(r.estado, 201);
    assert.equal((await estadoDe(mouse.id)).estado, 'Dado de baja');
  });

  test('la firma del colaborador es obligatoria: el acta siempre queda pendiente y no se puede evitar', async () => {
    const { acta, mouse } = await actaFirmada('C');
    const nuevo = await equipo('Mouse', 'CAM-M-C2');
    const r = await cambio({ actaOrigenId: acta.id, retiradoId: mouse.id, nuevoId: nuevo.id, pideFirma: false, estadoFirma: 'verificada' });
    assert.equal(r.estado, 201);
    assert.equal(r.cuerpo.estadoFirma, 'pendiente');
    assert.equal(r.cuerpo.firmada, false);
    assert.equal((await api('POST', `/actas/${r.cuerpo.id}/enlace`, undefined, token)).estado, 200);
  });

  test('se firma por enlace y se verifica como cualquier acta', async () => {
    const { acta, mouse } = await actaFirmada('D');
    const nuevo = await equipo('Mouse', 'CAM-M-D2');
    const c = (await cambio({ actaOrigenId: acta.id, retiradoId: mouse.id, nuevoId: nuevo.id })).cuerpo;
    const { token: t } = (await api('POST', `/actas/${c.id}/enlace`, undefined, token)).cuerpo;
    const abrir = await api('POST', `/firma/${t}/abrir`, { cedula: CEDULA });
    assert.equal(abrir.estado, 200);
    assert.equal(abrir.cuerpo.acta.tipo, 'Cambio de accesorio');
    assert.deepEqual(abrir.cuerpo.acta.accesorios.map((a) => a.serie), ['CAM-M-D2']);
    assert.equal((await api('POST', `/firma/${t}/firmar`, { cedula: CEDULA, firma: PNG, origen: 'dibujada', evidencia: {}, huella: null })).estado, 201);
    assert.equal((await api('POST', `/actas/${c.id}/verificar`, undefined, token)).cuerpo.estadoFirma, 'verificada');
  });

  test('reglas: acta firmada, tipo de acta, mismo tipo de accesorio, disponible y de esa persona', async () => {
    const { acta, mouse, teclado, laptop } = await actaFirmada('E');
    const sinFirmar = await actaFirmada('E2', false);
    const nuevoMouse = await equipo('Mouse', 'CAM-M-E3');
    const nuevoTeclado = await equipo('Teclado', 'CAM-T-E3');
    // acta sin firmar
    const a = await cambio({ actaOrigenId: sinFirmar.acta.id, retiradoId: sinFirmar.mouse.id, nuevoId: nuevoMouse.id });
    assert.equal(a.estado, 409);
    assert.equal(a.cuerpo.campo, 'actaOrigenId');
    // tipo distinto (un teclado nuevo para reemplazar un mouse)
    const b = await cambio({ actaOrigenId: acta.id, retiradoId: mouse.id, nuevoId: nuevoTeclado.id });
    assert.equal(b.estado, 409);
    assert.equal(b.cuerpo.campo, 'nuevoId');
    // accesorio que no es de esa acta
    const c = await cambio({ actaOrigenId: acta.id, retiradoId: sinFirmar.mouse.id, nuevoId: nuevoMouse.id });
    assert.equal(c.estado, 409);
    assert.equal(c.cuerpo.campo, 'retiradoId');
    // el equipo principal no es un accesorio retirable
    assert.equal((await cambio({ actaOrigenId: acta.id, retiradoId: laptop.id, nuevoId: nuevoMouse.id })).estado, 409);
    // nuevo no disponible (ya asignado) y mismo accesorio
    assert.equal((await cambio({ actaOrigenId: acta.id, retiradoId: mouse.id, nuevoId: teclado.id })).estado, 409);
    assert.equal((await cambio({ actaOrigenId: acta.id, retiradoId: mouse.id, nuevoId: mouse.id })).estado, 409);
    // datos mal formados
    assert.equal((await cambio({ actaOrigenId: acta.id, retiradoId: mouse.id, nuevoId: nuevoMouse.id, motivo: 'porque sí' })).estado, 400);
    assert.equal((await cambio({ actaOrigenId: acta.id, retiradoId: mouse.id, nuevoId: nuevoMouse.id, destino: 'Perdido' })).estado, 400);
    assert.equal((await cambio({ actaOrigenId: 99999, retiradoId: mouse.id, nuevoId: nuevoMouse.id })).estado, 404);
    // nada cambió
    assert.equal((await estadoDe(mouse.id)).estado, 'Asignado');
    assert.equal((await estadoDe(nuevoMouse.id)).estado, 'Disponible');
  });

  test('si el equipo principal ya fue devuelto no se puede hacer el cambio', async () => {
    const { acta, mouse, laptop } = await actaFirmada('F');
    const nuevo = await equipo('Mouse', 'CAM-M-F2');
    await api('POST', '/actas', { ...persona, tipo: 'Devolución', equipoId: laptop.id, hostname: 'HOST-F', accesorios: [mouse.id] }, token);
    const r = await cambio({ actaOrigenId: acta.id, retiradoId: mouse.id, nuevoId: nuevo.id });
    assert.equal(r.estado, 409);
  });

  test('una devolución no sirve como acta original; el cambio queda en la bitácora; borrar el acta original conserva el cambio', async () => {
    const { acta, mouse } = await actaFirmada('G');
    const nuevo = await equipo('Mouse', 'CAM-M-G2');
    const c = (await cambio({ actaOrigenId: acta.id, retiradoId: mouse.id, nuevoId: nuevo.id })).cuerpo;
    const dev = await cambio({ actaOrigenId: c.id, retiradoId: nuevo.id, nuevoId: mouse.id });
    assert.equal(dev.estado, 409); // un cambio no es acta original (se usa siempre la de entrega)
    const bit = (await api('GET', '/bitacora', undefined, token)).cuerpo;
    assert.ok(bit.some((b) => b.accion === 'acta_creada' && b.entidadId === c.id && b.detalle.tipo === 'Cambio de accesorio' && b.detalle.motivo === 'Se dañó'));
    assert.equal((await api('DELETE', `/actas/${acta.id}`, undefined, token, CON_CODIGO)).estado, 200);
    const lista = (await api('GET', '/actas', undefined, token)).cuerpo;
    const sigue = lista.find((a) => a.id === c.id);
    assert.ok(sigue, 'el acta de cambio se conserva');
    assert.equal(sigue.actaOrigenId, null);
    assert.equal(sigue.cambio.motivo, 'Se dañó');
  });
});
