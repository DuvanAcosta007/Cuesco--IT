// Utilidades de la firma de actas: estados, enlace, mensajes para compartir y manejo de la imagen de la firma.

// Flujo: pendiente → (el colaborador firma) → por_verificar → (IT revisa) → verificada | rechazada
// Una firma "rechazada" vuelve a quedar disponible para firmar de nuevo con el mismo enlace.
export const ESTADOS_FIRMA = {
  pendiente: { texto: 'Pendiente', tono: 'ambar' },
  por_verificar: { texto: 'Por verificar', tono: 'azul' },
  verificada: { texto: 'Firmada', tono: 'verde' },
  rechazada: { texto: 'Rechazada', tono: 'rojo' },
};

// Las actas antiguas solo tenían "firmada": true/false.
export const estadoFirma = (acta) => acta.estadoFirma ?? (acta.firmada ? 'verificada' : 'pendiente');

export const enlaceFirma = (token) => `${window.location.origin}${window.location.pathname}#/firmar/${token}`;

export const mensajeFirma = (acta, codigo, enlace) =>
  `Hola ${acta.colaborador}, del área de IT de Extractora El Estero. Por favor revisa y firma el acta ${codigo} (${acta.tipo.toLowerCase()} de ${acta.dispositivo}) en este enlace: ${enlace}\n\n` +
  'Tu firma será verificada por IT: el acta queda autorizada solo cuando el administrador la confirme.';

// Números colombianos de 10 dígitos reciben el indicativo 57; sin número abre WhatsApp para elegir el contacto.
export function urlWhatsApp(celular, texto) {
  const digitos = String(celular || '').replace(/\D/g, '');
  const numero = digitos.length === 10 ? `57${digitos}` : digitos;
  return `https://wa.me/${numero}?text=${encodeURIComponent(texto)}`;
}

export const urlCorreo = (correo, asunto, texto) =>
  `mailto:${encodeURIComponent(correo || '')}?subject=${encodeURIComponent(asunto)}&body=${encodeURIComponent(texto)}`;

export const cedulaOculta = (cedula) => {
  const c = String(cedula || '');
  return c.length > 4 ? `${'•'.repeat(c.length - 4)}${c.slice(-4)}` : c;
};

// Huella SHA-256 del contenido del acta: sirve para demostrar luego que no cambió después de firmarse.
export async function huellaActa(acta) {
  try {
    const texto = JSON.stringify([acta.id, acta.tipo, acta.colaborador, acta.area, acta.cargo, acta.dispositivo, acta.modelo, acta.serie, acta.obs, acta.fecha]);
    const bytes = new TextEncoder().encode(texto);
    const hash = await crypto.subtle.digest('SHA-256', bytes);
    return [...new Uint8Array(hash)].map((b) => b.toString(16).padStart(2, '0')).join('');
  } catch {
    return null; // crypto.subtle solo existe en páginas seguras (https o localhost)
  }
}
