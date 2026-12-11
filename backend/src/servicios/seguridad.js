import crypto from 'node:crypto';
import { config } from '../config.js';

export const sha256 = (texto) => crypto.createHash('sha256').update(texto).digest('hex');

// Token aleatorio de 192 bits para el enlace de firma.
export const nuevoToken = () => crypto.randomBytes(24).toString('base64url');

const llave = () => crypto.createHash('sha256').update(config.enlacesSecreto).digest();

// AES-256-GCM: permite volver a mostrar el enlace sin guardarlo en claro en la base de datos.
export function cifrar(texto) {
  const iv = crypto.randomBytes(12);
  const c = crypto.createCipheriv('aes-256-gcm', llave(), iv);
  const datos = Buffer.concat([c.update(texto, 'utf8'), c.final()]);
  return [iv, c.getAuthTag(), datos].map((b) => b.toString('base64url')).join('.');
}

export function descifrar(cifrado) {
  const [iv, tag, datos] = cifrado.split('.').map((s) => Buffer.from(s, 'base64url'));
  const d = crypto.createDecipheriv('aes-256-gcm', llave(), iv);
  d.setAuthTag(tag);
  return Buffer.concat([d.update(datos), d.final()]).toString('utf8');
}

export const soloDigitos = (v) => String(v ?? '').replace(/\D/g, '');

export const cedulaOculta = (cedula) => {
  const c = String(cedula ?? '');
  return c.length > 4 ? `${'•'.repeat(c.length - 4)}${c.slice(-4)}` : c;
};

// Comparación en tiempo constante (evita pistas por el tiempo de respuesta).
export function iguales(a, b) {
  const x = Buffer.from(String(a));
  const y = Buffer.from(String(b));
  return x.length === y.length && crypto.timingSafeEqual(x, y);
}
