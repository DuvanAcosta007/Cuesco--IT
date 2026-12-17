import { test, before, after, describe } from 'node:test';
import assert from 'node:assert/strict';
import { PNG, iniciar, pool } from './ayudas.js';

let api, login, cerrar, token, acta, enlace; // enlace = token del enlace de firma
const CEDULA = '74321456'; // Andrés Gómez, acta pendiente de la semilla
const firmar = (cuerpo = {}, t = enlace) => api('POST', `/firma/${t}/firmar`, { cedula: CEDULA, firma: PNG, origen: 'dibujada', evidencia: { trazos: 3, puntos: 80, duracionMs: 2500, puntero: 'touch' }, huella: 'a'.repeat(64), ...cuerpo });
const abrir = (cedula, t = enlace) => api('POST', `/firma/${t}/abrir`, { cedula });

before(async () => {
  ({ api, login, cerrar } = await iniciar());
  token = await login();
  acta = (await api('GET', '/actas', undefined, token)).cuerpo.find((a) => a.colaborador === 'Andrés Gómez');
});
after(async () => { await cerrar(); });

describe('Enlace de firma', () => {
  test('IT genera el enlace; al pedirlo de nuevo recibe el MISMO enlace', async () => {
    const a = await api('POST', `/actas/${acta.id}/enlace`, undefined, token);
    assert.equal(a.estado, 200);
    assert.ok(a.cuerpo.token.length >= 30);
    assert.equal(a.cuerpo.nuevo, true);
    enlace = a.cuerpo.token;
    const b = await api('POST', `/actas/${acta.id}/enlace`, undefined, token);
    assert.equal(b.cuerpo.token, enlace);
    assert.equal(b.cuerpo.nuevo, false);
  });

  test('el token NO queda guardado en claro en la base de datos', async () => {
    const { rows } = await pool.query('SELECT token_hash, token_cifrado FROM enlaces_firma WHERE acta_id = $1', [acta.id]);
    assert.equal(rows.length, 1);
    assert.match(rows[0].token_hash, /^[a-f0-9]{64}$/);
    assert.ok(!JSON.stringify(rows[0]).includes(enlace));
  });

  test('solo IT con sesión puede generar enlaces', async () => {
    assert.equal((await api('POST', `/actas/${acta.id}/enlace`)).estado, 401);
  });

  test('un acta ya firmada y verificada no admite enlace', async () => {
    const firmada = (await api('GET', '/actas', undefined, token)).cuerpo.find((a) => a.estadoFirma === 'verificada');
    assert.equal((await api('POST', `/actas/${firmada.id}/enlace`, undefined, token)).estado, 409);
  });
});

describe('El colaborador abre el enlace (público)', () => {
  test('antes de la cédula solo se sabe que el enlace sirve: no se filtra ningún dato', async () => {
    const r = await api('GET', `/firma/${enlace}`);
    assert.equal(r.estado, 200);
    assert.deepEqual(r.cuerpo, { estado: 'cedula' });
  });

  test('token inventado: enlace no válido', async () => {
    assert.deepEqual((await api('GET', '/firma/token-inventado-que-no-existe-xyz')).cuerpo, { estado: 'invalido' });
    assert.equal((await abrir(CEDULA, 'token-inventado-que-no-existe-xyz')).estado, 404);
  });

  test('cédula incorrecta: avisa cuántos intentos quedan', async () => {
    const r = await abrir('11111111');
    assert.equal(r.estado, 401);
    assert.equal(r.cuerpo.intentosRestantes, 4);
    assert.match(r.cuerpo.error, /Te quedan 4 intentos/);
    assert.ok(!JSON.stringify(r.cuerpo).includes('Andrés'));
  });

  test('cédula correcta (con puntos) abre el acta con datos mínimos y reinicia los intentos', async () => {
    const r = await abrir('74.321.456');
    assert.equal(r.estado, 200);
    assert.equal(r.cuerpo.estado, 'firmable');
    assert.equal(r.cuerpo.acta.colaborador, 'Andrés Gómez');
    assert.equal(r.cuerpo.acta.cedulaParcial, '••••1456');
    const texto = JSON.stringify(r.cuerpo);
    assert.ok(!texto.includes('74321456'), 'no debe mostrar la cédula completa');
    assert.ok(!texto.includes('Duvan'), 'no debe mostrar al técnico');
    const { rows } = await pool.query('SELECT intentos_cedula FROM enlaces_firma WHERE acta_id = $1', [acta.id]);
    assert.equal(rows[0].intentos_cedula, 0);
  });
});

describe('Firma y verificación', () => {
  test('rechaza firmas que no son imagen, pesan demasiado o vienen sin cédula correcta', async () => {
    assert.equal((await firmar({ firma: 'hola' })).estado, 400);
    assert.equal((await firmar({ firma: 'data:image/svg+xml;base64,PHN2Zz48L3N2Zz4=' })).estado, 400);
    assert.equal((await firmar({ firma: 'data:image/png;base64,' + 'A'.repeat(800_000) })).estado, 400);
    assert.equal((await firmar({ origen: 'escaneada' })).estado, 400);
    const mala = await firmar({ cedula: '99999999' });
    assert.equal(mala.estado, 401, 'la cédula se vuelve a comprobar al firmar');
    assert.equal(mala.cuerpo.intentosRestantes, 4);
  });

  test('firma válida: el acta queda "por verificar", no autorizada', async () => {
    const r = await firmar();
    assert.equal(r.estado, 201);
    const detalle = (await api('GET', `/actas/${acta.id}`, undefined, token)).cuerpo;
    assert.equal(detalle.estadoFirma, 'por_verificar');
    assert.equal(detalle.firmada, false);
    assert.equal(detalle.firma, PNG);
    assert.equal(detalle.firmaOrigen, 'dibujada');
    assert.equal(detalle.cedulaConfirmada, true);
    assert.deepEqual(detalle.firmaEvidencia, { trazos: 3, puntos: 80, duracionMs: 2500, puntero: 'touch' });
    assert.equal(detalle.firmaHuella, 'a'.repeat(64));
    assert.equal(detalle.historialFirmas.length, 1);
    const { rows } = await pool.query('SELECT firma_ip, fecha_firma FROM actas WHERE id = $1', [acta.id]);
    assert.ok(rows[0].firma_ip && rows[0].fecha_firma, 'el servidor registra IP y hora');
  });

  test('ya no se puede firmar otra vez, pero con la cédula se ve "por verificar"', async () => {
    assert.equal((await firmar()).estado, 409);
    const r = await abrir(CEDULA);
    assert.equal(r.cuerpo.estado, 'por_verificar');
  });

  test('solo IT con sesión puede verificar o rechazar', async () => {
    assert.equal((await api('POST', `/actas/${acta.id}/verificar`)).estado, 401);
    assert.equal((await api('POST', `/actas/${acta.id}/rechazar`, { motivo: 'no coincide' })).estado, 401);
  });

  test('IT rechaza: exige motivo, queda en el historial y el enlace vuelve a servir', async () => {
    assert.equal((await api('POST', `/actas/${acta.id}/rechazar`, { motivo: 'no' }, token)).estado, 400);
    const r = await api('POST', `/actas/${acta.id}/rechazar`, { motivo: 'No coincide con la firma de la cédula.' }, token);
    assert.equal(r.estado, 200);
    assert.equal(r.cuerpo.estadoFirma, 'rechazada');
    assert.equal(r.cuerpo.motivoRechazo, 'No coincide con la firma de la cédula.');
    assert.equal(r.cuerpo.tieneFirma, false);
    const detalle = (await api('GET', `/actas/${acta.id}`, undefined, token)).cuerpo;
    assert.equal(detalle.historialFirmas[0].resultado, 'rechazada');
    // la firma rechazada se conserva en el historial (auditoría)
    const { rows } = await pool.query('SELECT count(*)::int AS n FROM firmas_historial WHERE acta_id = $1 AND resultado = $2', [acta.id, 'rechazada']);
    assert.equal(rows[0].n, 1);
    // el colaborador ve el motivo y puede firmar de nuevo
    const abierto = await abrir(CEDULA);
    assert.equal(abierto.cuerpo.estado, 'firmable');
    assert.equal(abierto.cuerpo.acta.motivoRechazo, 'No coincide con la firma de la cédula.');
  });

  test('segunda firma subiendo una imagen; IT la verifica y el acta queda autorizada', async () => {
    assert.equal((await firmar({ origen: 'imagen', evidencia: { puntero: 'imagen' } })).estado, 201);
    const pend = (await api('GET', `/actas/${acta.id}`, undefined, token)).cuerpo;
    assert.equal(pend.firmaOrigen, 'imagen');
    const v = await api('POST', `/actas/${acta.id}/verificar`, undefined, token);
    assert.equal(v.estado, 200);
    assert.equal(v.cuerpo.estadoFirma, 'verificada');
    assert.equal(v.cuerpo.firmada, true);
    assert.equal(v.cuerpo.verificadaPor, 'Duvan Acosta');
    const final = (await api('GET', `/actas/${acta.id}`, undefined, token)).cuerpo;
    assert.deepEqual(final.historialFirmas.map((h) => h.resultado), ['verificada', 'rechazada']);
    assert.equal((await abrir(CEDULA)).cuerpo.estado, 'verificada');
  });

  test('verificar de nuevo o rechazar una firma ya resuelta da error', async () => {
    assert.equal((await api('POST', `/actas/${acta.id}/verificar`, undefined, token)).estado, 409);
    assert.equal((await api('POST', `/actas/${acta.id}/rechazar`, { motivo: 'ya estaba' }, token)).estado, 409);
  });

  test('la bitácora guarda la firma recibida, el rechazo y la verificación', async () => {
    const b = (await api('GET', '/bitacora?limite=100', undefined, token)).cuerpo;
    const acciones = b.map((x) => x.accion);
    for (const a of ['enlace_firma_generado', 'firma_recibida', 'firma_rechazada', 'firma_verificada']) assert.ok(acciones.includes(a), a);
    assert.equal(b.find((x) => x.accion === 'firma_recibida').usuario, 'colaborador (enlace de firma)');
  });
});

describe('Bloqueo y vigencia del enlace', () => {
  let otra, t2;
  before(async () => {
    const equipo = (await api('GET', '/equipos', undefined, token)).cuerpo.find((x) => x.serie === 'MT-DEP450-3302');
    otra = (await api('POST', '/actas', { hostname: 'EQ-TEST', tipo: 'Entrega', colaborador: 'Sara Díaz', cedula: '52333444', area: 'Extracción', equipoId: equipo.id }, token)).cuerpo;
    t2 = (await api('POST', `/actas/${otra.id}/enlace`, undefined, token)).cuerpo.token;
  });

  test('al 5.º intento con cédula incorrecta el enlace se bloquea (aunque luego pongan la correcta)', async () => {
    for (let i = 4; i >= 1; i -= 1) {
      const r = await abrir(`1000000${i}`, t2);
      assert.equal(r.cuerpo.intentosRestantes, i);
    }
    const quinto = await abrir('22222222', t2);
    assert.equal(quinto.estado, 423);
    assert.equal(quinto.cuerpo.bloqueado, true);
    assert.equal((await abrir('52333444', t2)).estado, 410, 'con la cédula correcta ya no abre');
    assert.deepEqual((await api('GET', `/firma/${t2}`)).cuerpo, { estado: 'bloqueado' });
    assert.equal((await firmar({ cedula: '52333444' }, t2)).estado, 410);
  });

  test('IT ve el bloqueo en la lista de actas y al generar otro enlace se desbloquea', async () => {
    const lista = (await api('GET', '/actas', undefined, token)).cuerpo;
    assert.equal(lista.find((a) => a.id === otra.id).bloqueado, true);
    const nuevo = await api('POST', `/actas/${otra.id}/enlace`, undefined, token);
    assert.equal(nuevo.cuerpo.nuevo, true);
    assert.notEqual(nuevo.cuerpo.token, t2);
    assert.equal((await abrir('52333444', nuevo.cuerpo.token)).estado, 200);
    assert.deepEqual((await api('GET', `/firma/${t2}`)).cuerpo, { estado: 'invalido' }, 'el enlace anterior quedó inservible');
    t2 = nuevo.cuerpo.token;
  });

  test('intentos simultáneos se cuentan bien: cinco a la vez bloquean el enlace', async () => {
    const equipo = (await api('GET', '/equipos', undefined, token)).cuerpo.find((x) => x.serie === 'SM-TABA9-4417');
    const a = (await api('POST', '/actas', { hostname: 'EQ-TEST', tipo: 'Entrega', colaborador: 'Luis Mora', cedula: '80111222', area: 'Calderas', equipoId: equipo.id }, token)).cuerpo;
    const t = (await api('POST', `/actas/${a.id}/enlace`, undefined, token)).cuerpo.token;
    await Promise.all(Array.from({ length: 5 }, (_, i) => abrir(`5555555${i}`, t)));
    assert.deepEqual((await api('GET', `/firma/${t}`)).cuerpo, { estado: 'bloqueado' });
  });

  test('un enlace vencido deja de servir y IT puede generar otro', async () => {
    await pool.query("UPDATE enlaces_firma SET vence_en = now() - interval '1 minute' WHERE token_hash = encode(sha256($1::bytea), 'hex')", [t2]);
    assert.deepEqual((await api('GET', `/firma/${t2}`)).cuerpo, { estado: 'vencido' });
    assert.equal((await abrir('52333444', t2)).estado, 410);
    const nuevo = await api('POST', `/actas/${otra.id}/enlace`, undefined, token);
    assert.equal(nuevo.cuerpo.nuevo, true);
    assert.equal((await abrir('52333444', nuevo.cuerpo.token)).estado, 200);
  });
});
