import { Router } from 'express';
import { z } from 'zod';
import { config } from '../config.js';
import { consulta, transaccion } from '../db.js';
import { conflicto, ErrorApi, noEncontrado } from '../errores.js';
import { registrar } from '../servicios/bitacora.js';
import { soloSuperadmin, exigirCodigoIT } from '../middleware/auth.js';
import { borrarActaConTransaccion, impactoActa } from '../servicios/eliminacion.js';
import { modeloActa } from '../servicios/modelos.js';
import { cifrar, descifrar, nuevoToken, sha256 } from '../servicios/seguridad.js';
import { actaSchema, cambioSchema, idSchema, TIPO_CAMBIO, TIPOS_CON_ESPECIFICACIONES, texto, textoOpcional } from '../validacion.js';

export const rutasActas = Router();

// Todo menos la imagen de la firma (pesada): esa solo se pide en el detalle.
export const COLUMNAS_ACTA = `a.id, a.tipo, a.colaborador, a.cedula, a.area, a.cargo, a.celular, a.correo, a.equipo_id, a.dispositivo, a.modelo, a.serie, a.ram, a.almacenamiento, a.hostname,
  a.obs, a.tecnico, a.fecha, a.accesorios, a.acta_origen_id, a.cambio, a.estado_firma, a.firma_origen, a.firma_evidencia, a.firma_huella, a.firma_dispositivo, a.cedula_confirmada,
  a.fecha_firma, a.verificada_por_nombre, a.fecha_verificacion, a.motivo_rechazo, (a.firma_imagen IS NOT NULL) AS tiene_firma,
  COALESCE((SELECT e.bloqueado FROM enlaces_firma e WHERE e.acta_id = a.id AND NOT e.reemplazado ORDER BY e.id DESC LIMIT 1), false) AS enlace_bloqueado`;

const obtener = async (id, q = { query: consulta }) => {
  const { rows } = await q.query(`SELECT ${COLUMNAS_ACTA} FROM actas a WHERE a.id = $1`, [id]);
  return rows[0] ?? null;
};

rutasActas.get('/', async (_req, res) => {
  const { rows } = await consulta(`SELECT ${COLUMNAS_ACTA} FROM actas a ORDER BY a.fecha DESC, a.id DESC`);
  res.json(rows.map((a) => modeloActa(a)));
});

// Detalle: incluye la imagen de la firma y el historial de firmas recibidas.
rutasActas.get('/:id', async (req, res) => {
  const id = idSchema.parse(req.params.id);
  const { rows } = await consulta(`SELECT ${COLUMNAS_ACTA}, a.firma_imagen FROM actas a WHERE a.id = $1`, [id]);
  if (!rows[0]) throw noEncontrado('El acta');
  const historial = await consulta(
    'SELECT id, origen, firmada_en, resultado, motivo, revisada_en FROM firmas_historial WHERE acta_id = $1 ORDER BY id DESC', [id]);
  res.json({
    ...modeloActa(rows[0], { conFirma: true }),
    historialFirmas: historial.rows.map((h) => ({ id: h.id, origen: h.origen, firmadaEn: h.firmada_en, resultado: h.resultado, motivo: h.motivo, revisadaEn: h.revisada_en })),
  });
});

rutasActas.post('/', async (req, res) => {
  const d = actaSchema.parse(req.body);
  const acta = await transaccion(async (c) => {
    if (d.accesorios.includes(d.equipoId)) throw conflicto('El equipo principal no puede repetirse como accesorio.', { campo: 'accesorios' });
    // Se bloquean todos los equipos del acta de una vez (en orden, para evitar bloqueos cruzados entre actas simultáneas).
    const { rows } = await c.query('SELECT * FROM equipos WHERE id = ANY($1::int[]) ORDER BY id FOR UPDATE', [[d.equipoId, ...d.accesorios]]);
    const equipo = rows.find((e) => e.id === d.equipoId);
    if (!equipo) throw noEncontrado('El equipo seleccionado');
    if (equipo.estado === 'Dado de baja') throw conflicto('Ese equipo está dado de baja y no admite actas.', { campo: 'equipoId' });
    // Los computadores se identifican por su hostname (nombre en la red): con él se sabe a qué área pertenecen.
    const conHostname = TIPOS_CON_ESPECIFICACIONES.includes(equipo.tipo);
    if (conHostname && !d.hostname) throw new ErrorApi(400, 'Escribe el hostname asignado al equipo.', { campo: 'hostname' });
    const hostname = conHostname ? d.hostname : '';

    // Cada accesorio sigue la misma regla de estado: entrega y préstamo salen de Disponibles; la devolución, de Asignados.
    const esperado = d.tipo === 'Devolución' ? 'Asignado' : 'Disponible';
    const accesorios = d.accesorios.map((id) => {
      const e = rows.find((x) => x.id === id);
      if (!e) throw noEncontrado('Un accesorio seleccionado');
      if (e.estado !== esperado) throw conflicto(`El accesorio ${e.tipo} ${e.serie} no está ${esperado === 'Asignado' ? 'asignado' : 'disponible'}.`, { campo: 'accesorios' });
      return e;
    });

    const fotoAccesorios = accesorios.map((e) => ({ equipoId: e.id, tipo: e.tipo, modelo: `${e.marca} ${e.modelo}`.trim(), serie: e.serie, telefono: e.telefono ?? '' }));
    const creada = await c.query(
      `INSERT INTO actas (tipo, colaborador, cedula, area, cargo, celular, correo, equipo_id, dispositivo, modelo, serie, obs, tecnico_id, tecnico, accesorios, ram, almacenamiento, hostname)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18) RETURNING id`,
      [d.tipo, d.colaborador, d.cedula, d.area, d.cargo, d.celular, d.correo, equipo.id, equipo.tipo, `${equipo.marca} ${equipo.modelo}`.trim(),
        equipo.serie, d.obs, req.usuario.id, req.usuario.nombre, JSON.stringify(fotoAccesorios), equipo.ram, equipo.almacenamiento, hostname],
    );
    for (const e of [equipo, ...accesorios]) {
      await c.query(
        'UPDATE equipos SET estado = $2, responsable = $3, actualizado_en = now() WHERE id = $1',
        d.tipo === 'Devolución' ? [e.id, 'Disponible', ''] : [e.id, 'Asignado', d.colaborador],
      );
    }
    // El equipo recuerda su último hostname para sugerirlo en la próxima acta.
    if (hostname) await c.query('UPDATE equipos SET hostname = $2 WHERE id = $1', [equipo.id, hostname]);
    await registrar({ usuario: req.usuario, accion: 'acta_creada', entidad: 'acta', entidadId: creada.rows[0].id, detalle: { tipo: d.tipo, equipoId: equipo.id, accesorios: d.accesorios }, ip: req.ip }, c);
    return obtener(creada.rows[0].id, c);
  });
  res.status(201).json(modeloActa(acta));
});

// Cambio de accesorio: reemplaza un accesorio de un acta ya firmada. El acta original no se modifica; el cambio queda en un acta nueva
// (que el colaborador debe firmar) ligada a ella, y el accesorio retirado pasa al destino que elija IT.
rutasActas.post('/cambio', async (req, res) => {
  const d = cambioSchema.parse(req.body);
  const acta = await transaccion(async (c) => {
    const { rows: origenes } = await c.query(`SELECT ${COLUMNAS_ACTA} FROM actas a WHERE a.id = $1 FOR UPDATE OF a`, [d.actaOrigenId]);
    const origen = origenes[0];
    if (!origen) throw noEncontrado('El acta original');
    if (!['Entrega', 'Préstamo temporal'].includes(origen.tipo)) throw conflicto('El cambio se hace sobre un acta de entrega o de préstamo.', { campo: 'actaOrigenId' });
    if (!['verificada', 'por_verificar'].includes(origen.estado_firma)) throw conflicto('El acta original todavía no está firmada.', { campo: 'actaOrigenId' });
    if (d.retiradoId === d.nuevoId) throw conflicto('El accesorio nuevo no puede ser el mismo que se retira.', { campo: 'nuevoId' });

    // Accesorios que esa persona recibió con esa acta (o en cambios anteriores sobre ella).
    const { rows: previos } = await c.query('SELECT accesorios FROM actas WHERE acta_origen_id = $1', [origen.id]);
    const delActa = new Set([origen, ...previos].flatMap((a) => (a.accesorios ?? []).map((x) => x.equipoId)));

    const { rows } = await c.query('SELECT * FROM equipos WHERE id = ANY($1::int[]) ORDER BY id FOR UPDATE', [[origen.equipo_id, d.retiradoId, d.nuevoId]]);
    const principal = rows.find((e) => e.id === origen.equipo_id);
    const retirado = rows.find((e) => e.id === d.retiradoId);
    const nuevo = rows.find((e) => e.id === d.nuevoId);
    if (!principal || principal.estado !== 'Asignado' || principal.responsable !== origen.colaborador) {
      throw conflicto('El equipo de esa acta ya no está asignado a esa persona.', { campo: 'actaOrigenId' });
    }
    if (!retirado || !delActa.has(retirado.id) || retirado.estado !== 'Asignado' || retirado.responsable !== origen.colaborador) {
      throw conflicto('Ese accesorio ya no lo tiene la persona con esa acta.', { campo: 'retiradoId' });
    }
    if (!nuevo) throw noEncontrado('El accesorio nuevo');
    if (nuevo.estado !== 'Disponible') throw conflicto(`El accesorio ${nuevo.tipo} ${nuevo.serie} no está disponible.`, { campo: 'nuevoId' });
    if (nuevo.tipo !== retirado.tipo) throw conflicto(`El accesorio nuevo debe ser del mismo tipo (${retirado.tipo}).`, { campo: 'nuevoId' });

    const foto = (e) => ({ equipoId: e.id, tipo: e.tipo, modelo: `${e.marca} ${e.modelo}`.trim(), serie: e.serie, telefono: e.telefono ?? '' });
    const cambio = { retirado: foto(retirado), nuevo: foto(nuevo), motivo: d.motivo, destino: d.destino, detalle: d.detalle };
    const creada = await c.query(
      `INSERT INTO actas (tipo, colaborador, cedula, area, cargo, celular, correo, equipo_id, dispositivo, modelo, serie, obs, tecnico_id, tecnico, accesorios, ram, almacenamiento, hostname, acta_origen_id, cambio, estado_firma)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, '', $12, $13, $14, $15, $16, $17, $18, $19, $20) RETURNING id`,
      [TIPO_CAMBIO, origen.colaborador, origen.cedula, origen.area, origen.cargo, origen.celular, origen.correo, principal.id, principal.tipo, `${principal.marca} ${principal.modelo}`.trim(),
        principal.serie, req.usuario.id, req.usuario.nombre, JSON.stringify([foto(nuevo)]), principal.ram, principal.almacenamiento, principal.hostname || origen.hostname,
        origen.id, JSON.stringify(cambio), 'pendiente'], // la firma del colaborador es obligatoria: sin ella no hay acta vigente
    );
    await c.query('UPDATE equipos SET estado = $2, responsable = $3, actualizado_en = now() WHERE id = $1', [nuevo.id, 'Asignado', origen.colaborador]);
    await c.query('UPDATE equipos SET estado = $2, responsable = $3, actualizado_en = now() WHERE id = $1', [retirado.id, d.destino, '']);
    await registrar({
      usuario: req.usuario, accion: 'acta_creada', entidad: 'acta', entidadId: creada.rows[0].id, ip: req.ip,
      detalle: { tipo: TIPO_CAMBIO, actaOrigenId: origen.id, retiradoId: retirado.id, nuevoId: nuevo.id, motivo: d.motivo, destino: d.destino },
    }, c);
    return obtener(creada.rows[0].id, c);
  });
  res.status(201).json(modeloActa(acta));
});

rutasActas.get('/:id/impacto', async (req, res) => {
  res.json(await impactoActa(idSchema.parse(req.params.id), { query: consulta }));
});

// Solo el superadministrador borra (incluso un acta firmada). Los colaboradores piden la eliminación en /api/eliminaciones.
rutasActas.delete('/:id', soloSuperadmin, exigirCodigoIT, async (req, res) => {
  const impacto = await borrarActaConTransaccion(idSchema.parse(req.params.id), { usuario: req.usuario, ip: req.ip });
  res.json({ ok: true, impacto });
});

rutasActas.patch('/:id/contacto', async (req, res) => {
  const id = idSchema.parse(req.params.id);
  const d = z.object({ celular: textoOpcional(20), correo: z.union([z.literal(''), z.email('El correo no es válido.')]).default('') }).parse(req.body);
  const r = await consulta('UPDATE actas SET celular = $2, correo = $3 WHERE id = $1 RETURNING id', [id, d.celular, d.correo]);
  if (!r.rows[0]) throw noEncontrado('El acta');
  res.json({ ok: true });
});

// ---------- Enlace de firma ----------

// Devuelve el enlace vigente del acta (para volver a mostrarlo) o crea uno nuevo; el anterior queda inservible.
rutasActas.post('/:id/enlace', async (req, res) => {
  const id = idSchema.parse(req.params.id);
  const resultado = await transaccion(async (c) => {
    const { rows } = await c.query('SELECT id, estado_firma FROM actas WHERE id = $1 FOR UPDATE', [id]);
    if (!rows[0]) throw noEncontrado('El acta');
    if (!['pendiente', 'rechazada'].includes(rows[0].estado_firma)) throw conflicto('Esta acta ya fue firmada.');

    const { rows: activos } = await c.query(
      'SELECT * FROM enlaces_firma WHERE acta_id = $1 AND NOT reemplazado AND NOT bloqueado AND vence_en > now() ORDER BY id DESC LIMIT 1', [id]);
    if (activos[0]) return { token: descifrar(activos[0].token_cifrado), venceEn: activos[0].vence_en, nuevo: false };

    await c.query('UPDATE enlaces_firma SET reemplazado = TRUE WHERE acta_id = $1', [id]);
    const token = nuevoToken();
    const vence = new Date(Date.now() + config.vigenciaEnlaceMs);
    await c.query(
      'INSERT INTO enlaces_firma (acta_id, token_hash, token_cifrado, vence_en, creado_por) VALUES ($1, $2, $3, $4, $5)',
      [id, sha256(token), cifrar(token), vence, req.usuario.id]);
    await registrar({ usuario: req.usuario, accion: 'enlace_firma_generado', entidad: 'acta', entidadId: id, ip: req.ip }, c);
    return { token, venceEn: vence, nuevo: true };
  });
  res.json({ ...resultado, venceEn: new Date(resultado.venceEn).toISOString() });
});

// ---------- Verificación de la firma por IT ----------

rutasActas.post('/:id/verificar', async (req, res) => {
  const id = idSchema.parse(req.params.id);
  const acta = await transaccion(async (c) => {
    const { rows } = await c.query('SELECT id, estado_firma FROM actas WHERE id = $1 FOR UPDATE', [id]);
    if (!rows[0]) throw noEncontrado('El acta');
    if (rows[0].estado_firma !== 'por_verificar') throw conflicto('Esta acta no tiene una firma por verificar.');
    await c.query(
      `UPDATE actas SET estado_firma = 'verificada', verificada_por = $2, verificada_por_nombre = $3, fecha_verificacion = now(), motivo_rechazo = '' WHERE id = $1`,
      [id, req.usuario.id, req.usuario.nombre]);
    await c.query(
      `UPDATE firmas_historial SET resultado = 'verificada', revisada_por = $2, revisada_en = now()
       WHERE id = (SELECT max(id) FROM firmas_historial WHERE acta_id = $1 AND resultado = 'por_verificar')`, [id, req.usuario.id]);
    await registrar({ usuario: req.usuario, accion: 'firma_verificada', entidad: 'acta', entidadId: id, ip: req.ip }, c);
    return obtener(id, c);
  });
  res.json(modeloActa(acta));
});

// La firma rechazada se guarda en el historial; el acta vuelve a quedar disponible para firmar de nuevo.
rutasActas.post('/:id/rechazar', async (req, res) => {
  const id = idSchema.parse(req.params.id);
  const { motivo } = z.object({ motivo: texto('Explica brevemente por qué se rechaza.', 500).refine((m) => m.length >= 5, 'Explica brevemente por qué se rechaza (mínimo 5 letras).') }).parse(req.body);
  const acta = await transaccion(async (c) => {
    const { rows } = await c.query('SELECT id, estado_firma FROM actas WHERE id = $1 FOR UPDATE', [id]);
    if (!rows[0]) throw noEncontrado('El acta');
    if (rows[0].estado_firma !== 'por_verificar') throw conflicto('Esta acta no tiene una firma por verificar.');
    await c.query(
      `UPDATE actas SET estado_firma = 'rechazada', firma_imagen = NULL, firma_origen = NULL, firma_evidencia = NULL, firma_huella = NULL,
         firma_dispositivo = NULL, firma_ip = NULL, fecha_firma = NULL, cedula_confirmada = FALSE, motivo_rechazo = $2,
         verificada_por = $3, verificada_por_nombre = $4, fecha_verificacion = now() WHERE id = $1`,
      [id, motivo, req.usuario.id, req.usuario.nombre]);
    await c.query(
      `UPDATE firmas_historial SET resultado = 'rechazada', motivo = $2, revisada_por = $3, revisada_en = now()
       WHERE id = (SELECT max(id) FROM firmas_historial WHERE acta_id = $1 AND resultado = 'por_verificar')`, [id, motivo, req.usuario.id]);
    // El mismo enlace vuelve a servir, con la vigencia renovada.
    await c.query(
      `UPDATE enlaces_firma SET vence_en = $2, bloqueado = FALSE, intentos_cedula = 0
       WHERE id = (SELECT max(id) FROM enlaces_firma WHERE acta_id = $1 AND NOT reemplazado)`,
      [id, new Date(Date.now() + config.vigenciaEnlaceMs)]);
    await registrar({ usuario: req.usuario, accion: 'firma_rechazada', entidad: 'acta', entidadId: id, detalle: { motivo }, ip: req.ip }, c);
    return obtener(id, c);
  });
  res.json(modeloActa(acta));
});
