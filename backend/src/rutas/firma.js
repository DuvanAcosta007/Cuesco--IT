// Rutas PÚBLICAS de la firma: las usa el colaborador desde el enlace, sin cuenta.
// Antes de escribir la cédula solo se sabe si el enlace sirve; no se muestra nada del acta.
import { Router } from 'express';
import { z } from 'zod';
import { config } from '../config.js';
import { transaccion } from '../db.js';
import { ErrorApi } from '../errores.js';
import { registrar } from '../servicios/bitacora.js';
import { cedulaOculta, sha256, soloDigitos } from '../servicios/seguridad.js';
import { firmaSchema } from '../validacion.js';

export const rutasFirma = Router();

const iso = (f) => (f ? new Date(f).toISOString() : null);

// Bloquea la fila del enlace para que los intentos de cédula se cuenten bien aunque lleguen a la vez.
async function cargar(c, token) {
  if (!/^[A-Za-z0-9_-]{20,64}$/.test(token)) return null;
  const { rows } = await c.query(
    `SELECT e.id AS enlace_id, e.vence_en, e.bloqueado, e.intentos_cedula, a.*
     FROM enlaces_firma e JOIN actas a ON a.id = e.acta_id
     WHERE e.token_hash = $1 AND NOT e.reemplazado FOR UPDATE OF e`, [sha256(token)]);
  return rows[0] ?? null;
}

// 'invalido' | 'bloqueado' | 'vencido' | 'cedula' (sirve, falta la cédula)
function estadoEnlace(f) {
  if (!f) return 'invalido';
  if (f.bloqueado) return 'bloqueado';
  if (['verificada', 'por_verificar'].includes(f.estado_firma)) return 'cedula';
  return new Date(f.vence_en) > new Date() ? 'cedula' : 'vencido';
}

const MENSAJES = {
  invalido: 'No encontramos el acta de este enlace.',
  vencido: 'Este enlace venció. Pide al área de IT que te envíe uno nuevo.',
  bloqueado: 'El enlace está bloqueado por demasiados intentos con una cédula incorrecta. Pide al área de IT que te envíe uno nuevo.',
};

const publica = (f) => ({
  id: f.id, tipo: f.tipo, fecha: iso(f.fecha), colaborador: f.colaborador, cedulaParcial: cedulaOculta(f.cedula), area: f.area, cargo: f.cargo,
  dispositivo: f.dispositivo, modelo: f.modelo, serie: f.serie, ram: f.ram, almacenamiento: f.almacenamiento, hostname: f.hostname, obs: f.obs, accesorios: (f.accesorios ?? []).map(({ tipo, modelo, serie, telefono }) => ({ tipo, modelo, serie, telefono: telefono ?? '' })), motivoRechazo: f.motivo_rechazo ?? '',
  fechaFirma: iso(f.fecha_firma), fechaVerificacion: iso(f.fecha_verificacion),
});

const estadoActa = (f) => ({ verificada: 'verificada', por_verificar: 'por_verificar' }[f.estado_firma] ?? 'firmable');

// Cuenta el intento fallido (y bloquea al llegar al máximo). Devuelve null si la cédula coincide.
async function validarCedula(c, f, cedula) {
  if (soloDigitos(cedula) === soloDigitos(f.cedula)) {
    if (f.intentos_cedula) await c.query('UPDATE enlaces_firma SET intentos_cedula = 0 WHERE id = $1', [f.enlace_id]);
    return null;
  }
  const intentos = f.intentos_cedula + 1;
  if (intentos >= config.maxIntentosCedula) {
    await c.query('UPDATE enlaces_firma SET bloqueado = TRUE, intentos_cedula = 0 WHERE id = $1', [f.enlace_id]);
    await registrar({ usuario: null, accion: 'enlace_firma_bloqueado', entidad: 'acta', entidadId: f.id, detalle: { motivo: 'cédula incorrecta' } }, c);
    return { estado: 423, error: MENSAJES.bloqueado, bloqueado: true };
  }
  await c.query('UPDATE enlaces_firma SET intentos_cedula = $2 WHERE id = $1', [f.enlace_id, intentos]);
  const quedan = config.maxIntentosCedula - intentos;
  return { estado: 401, error: `La cédula no coincide con la del acta. Te quedan ${quedan} ${quedan === 1 ? 'intento' : 'intentos'}.`, intentosRestantes: quedan };
}

const fallar = ({ estado, error, ...extra }) => new ErrorApi(estado, error, extra);

rutasFirma.get('/:token', async (req, res) => {
  const f = await transaccion((c) => cargar(c, req.params.token));
  res.json({ estado: estadoEnlace(f) });
});

rutasFirma.post('/:token/abrir', async (req, res) => {
  const { cedula } = z.object({ cedula: z.string({ error: 'Escribe tu cédula.' }).max(30) }).parse(req.body);
  const salida = await transaccion(async (c) => {
    const f = await cargar(c, req.params.token);
    const estado = estadoEnlace(f);
    if (estado !== 'cedula') return { fallo: { estado: estado === 'invalido' ? 404 : 410, error: MENSAJES[estado], enlace: estado, bloqueado: estado === 'bloqueado' } };
    const fallo = await validarCedula(c, f, cedula);
    if (fallo) return { fallo };
    return { estado: estadoActa(f), acta: publica(f) };
  });
  if (salida.fallo) throw fallar(salida.fallo);
  res.json(salida);
});

rutasFirma.post('/:token/firmar', async (req, res) => {
  const d = firmaSchema.parse(req.body);
  const salida = await transaccion(async (c) => {
    const f = await cargar(c, req.params.token);
    const estado = estadoEnlace(f);
    if (estado !== 'cedula') return { fallo: { estado: estado === 'invalido' ? 404 : 410, error: MENSAJES[estado], enlace: estado, bloqueado: estado === 'bloqueado' } };
    if (!['pendiente', 'rechazada'].includes(f.estado_firma)) return { fallo: { estado: 409, error: 'Esta acta ya fue firmada.' } };
    const fallo = await validarCedula(c, f, d.cedula);
    if (fallo) return { fallo };

    const dispositivo = String(req.headers['user-agent'] ?? '').slice(0, 200);
    await c.query(
      `UPDATE actas SET estado_firma = 'por_verificar', firma_imagen = $2, firma_origen = $3, firma_evidencia = $4, firma_huella = $5,
         firma_dispositivo = $6, firma_ip = $7, fecha_firma = now(), cedula_confirmada = TRUE, motivo_rechazo = '' WHERE id = $1`,
      [f.id, d.firma, d.origen, d.evidencia, d.huella ?? null, dispositivo, req.ip]);
    await c.query(
      'INSERT INTO firmas_historial (acta_id, firma_imagen, origen, evidencia, huella, dispositivo, ip) VALUES ($1, $2, $3, $4, $5, $6, $7)',
      [f.id, d.firma, d.origen, d.evidencia, d.huella ?? null, dispositivo, req.ip]);
    await registrar({ usuario: null, accion: 'firma_recibida', entidad: 'acta', entidadId: f.id, detalle: { origen: d.origen }, ip: req.ip }, c);
    return { ok: true };
  });
  if (salida.fallo) throw fallar(salida.fallo);
  res.status(201).json(salida);
});
