import { test, before, after, describe } from 'node:test';
import assert from 'node:assert/strict';
import { CON_CODIGO, iniciar } from './ayudas.js';

let api, subir, bajar, login, cerrar, token, equipo, acta;

// Archivos mínimos con el encabezado real de cada formato.
const PDF = Buffer.from('%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF');
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');
const ZIP = Buffer.concat([Buffer.from([0x50, 0x4b, 0x03, 0x04]), Buffer.alloc(40, 1)]);

before(async () => {
  ({ api, subir, bajar, login, cerrar } = await iniciar());
  token = await login();
  const lista = (await api('GET', '/equipos', undefined, token)).cuerpo;
  equipo = lista.find((e) => e.serie === 'DL-5440-8841');
  acta = (await api('GET', '/actas', undefined, token)).cuerpo[0];
});
after(async () => { await cerrar(); });

describe('Documentos adjuntos', () => {
  test('exigen sesión', async () => {
    assert.equal((await api('GET', `/documentos/equipo/${equipo.id}`)).estado, 401);
    assert.equal((await subir(`/documentos/equipo/${equipo.id}`, 'a.pdf', PDF)).estado, 401);
    assert.equal((await api('GET', '/documentos/1')).estado, 401);
  });

  test('sube un PDF a un equipo, lo lista (sin contenido) y lo descarga idéntico', async () => {
    const r = await subir(`/documentos/equipo/${equipo.id}`, 'Factura compra.pdf', PDF, token);
    assert.equal(r.estado, 201);
    assert.equal(r.cuerpo.nombre, 'Factura compra.pdf');
    assert.equal(r.cuerpo.tipo, 'application/pdf');
    assert.equal(r.cuerpo.tamano, PDF.length);
    assert.equal(r.cuerpo.subidoPor, 'Duvan Acosta');
    assert.equal(r.cuerpo.entidad, 'equipo');
    assert.ok(!('contenido' in r.cuerpo));

    const lista = await api('GET', `/documentos/equipo/${equipo.id}`, undefined, token);
    assert.equal(lista.cuerpo.length, 1);
    assert.ok(!JSON.stringify(lista.cuerpo).includes('contenido'));

    const d = await bajar(`/documentos/${r.cuerpo.id}`, token);
    assert.equal(d.estado, 200);
    assert.equal(d.cabeceras.get('content-type'), 'application/pdf');
    assert.match(d.cabeceras.get('content-disposition'), /^attachment;/);
    assert.deepEqual(d.contenido, PDF);
  });

  test('sube una imagen y un Word al acta, con nombre con tildes', async () => {
    const img = await subir(`/documentos/acta/${acta.id}`, 'Foto del acta firmada.PNG', PNG, token);
    assert.equal(img.estado, 201);
    assert.equal(img.cuerpo.tipo, 'image/png');
    const doc = await subir(`/documentos/acta/${acta.id}`, 'Acta escaneada ñandú.docx', ZIP, token);
    assert.equal(doc.estado, 201);
    const d = await bajar(`/documentos/${doc.cuerpo.id}`, token);
    assert.match(d.cabeceras.get('content-disposition'), /filename\*=UTF-8''Acta%20escaneada%20%C3%B1and%C3%BA\.docx/);
    const lista = await api('GET', `/documentos/acta/${acta.id}`, undefined, token);
    assert.equal(lista.cuerpo.length, 2);
    assert.equal((await api('GET', `/documentos/equipo/${acta.equipoId}`, undefined, token)).cuerpo.filter((x) => x.nombre.includes('ñandú')).length, 0);
  });

  test('rechaza tipos no permitidos, contenido falso, archivos vacíos y demasiado grandes', async () => {
    const exe = await subir(`/documentos/equipo/${equipo.id}`, 'virus.exe', Buffer.from('MZ....'), token);
    assert.equal(exe.estado, 400);
    assert.match(exe.cuerpo.error, /no permitido/);
    const falso = await subir(`/documentos/equipo/${equipo.id}`, 'renombrado.pdf', Buffer.from('MZ esto no es un pdf'), token);
    assert.equal(falso.estado, 400);
    assert.match(falso.cuerpo.error, /no corresponde/);
    assert.equal((await subir(`/documentos/equipo/${equipo.id}`, 'vacio.pdf', Buffer.alloc(0), token)).estado, 400);
    assert.equal((await subir(`/documentos/equipo/${equipo.id}`, 'sin-extension', PDF, token)).estado, 400);
    const grande = Buffer.concat([PDF, Buffer.alloc(5 * 1024 * 1024)]);
    assert.equal((await subir(`/documentos/equipo/${equipo.id}`, 'grande.pdf', grande, token)).estado, 413);
    // un cuerpo que no es de archivo (JSON) tampoco se acepta
    assert.equal((await subir(`/documentos/equipo/${equipo.id}`, 'a.pdf', '{"a":1}', token, 'application/json')).estado, 400);
    assert.equal((await api('GET', `/documentos/equipo/${equipo.id}`, undefined, token)).cuerpo.length, 1);
  });

  test('un equipo o acta que no existe da 404; un id raro, 400', async () => {
    assert.equal((await subir('/documentos/equipo/99999', 'a.pdf', PDF, token)).estado, 404);
    assert.equal((await subir('/documentos/acta/99999', 'a.pdf', PDF, token)).estado, 404);
    assert.equal((await api('GET', '/documentos/99999', undefined, token)).estado, 404);
    assert.equal((await api('GET', '/documentos/abc', undefined, token)).estado, 400);
  });

  test('elimina un documento, queda en la bitácora y ya no se descarga', async () => {
    const lista = (await api('GET', `/documentos/equipo/${equipo.id}`, undefined, token)).cuerpo;
    const r = await api('DELETE', `/documentos/${lista[0].id}`, undefined, token);
    assert.equal(r.estado, 200);
    assert.equal((await api('DELETE', `/documentos/${lista[0].id}`, undefined, token)).estado, 404);
    assert.equal((await bajar(`/documentos/${lista[0].id}`, token)).estado, 404);
    const b = (await api('GET', '/bitacora?limite=30', undefined, token)).cuerpo;
    assert.ok(b.some((x) => x.accion === 'documento_subido'));
    assert.ok(b.some((x) => x.accion === 'documento_eliminado'));
  });

  test('al eliminar un acta se borran sus documentos', async () => {
    const lista = (await api('GET', '/actas', undefined, token)).cuerpo;
    const pendiente = lista.find((a) => a.estadoFirma === 'pendiente');
    await subir(`/documentos/acta/${pendiente.id}`, 'soporte.pdf', PDF, token);
    assert.equal((await api('DELETE', `/actas/${pendiente.id}`, undefined, token, CON_CODIGO)).estado, 200);
    assert.equal((await api('GET', `/documentos/acta/${pendiente.id}`, undefined, token)).cuerpo.length, 0);
  });

  test('límite de documentos por registro', async () => {
    let ultimo;
    for (let i = 0; i < 31; i += 1) ultimo = await subir(`/documentos/equipo/${equipo.id}`, `d${i}.pdf`, PDF, token);
    assert.equal(ultimo.estado, 409);
  });
});
