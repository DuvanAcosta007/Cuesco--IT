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
    const texto = JSON.stringify([acta.id, acta.tipo, acta.colaborador, acta.area, acta.cargo, acta.dispositivo, acta.modelo, acta.serie, acta.obs, acta.fecha, ...(acta.accesorios?.length ? [acta.accesorios.map((a) => [a.tipo, a.serie])] : [])]);
    const bytes = new TextEncoder().encode(texto);
    const hash = await crypto.subtle.digest('SHA-256', bytes);
    return [...new Uint8Array(hash)].map((b) => b.toString(16).padStart(2, '0')).join('');
  } catch {
    return null; // crypto.subtle solo existe en páginas seguras (https o localhost)
  }
}

// Reduce la imagen subida (ancho máx. 700 px, JPG sobre fondo blanco) para que pese poco.
export function procesarImagenFirma(archivo) {
  return new Promise((resolver, rechazar) => {
    if (!archivo.type.startsWith('image/')) return rechazar(new Error('El archivo debe ser una imagen (JPG o PNG).'));
    if (archivo.size > 8 * 1024 * 1024) return rechazar(new Error('La imagen pesa más de 8 MB.'));
    const url = URL.createObjectURL(archivo);
    const img = new Image();
    img.onload = () => {
      const escala = Math.min(1, 700 / img.width);
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(img.width * escala);
      canvas.height = Math.round(img.height * escala);
      const c = canvas.getContext('2d');
      c.fillStyle = '#fff';
      c.fillRect(0, 0, canvas.width, canvas.height);
      c.drawImage(img, 0, 0, canvas.width, canvas.height);
      URL.revokeObjectURL(url);
      resolver(canvas.toDataURL('image/jpeg', 0.85));
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      rechazar(new Error('No se pudo leer la imagen. Prueba con otra.'));
    };
    img.src = url;
  });
}
