// Reglas de los documentos adjuntos: qué tipos se aceptan, tamaño máximo y comprobación del contenido real.
import { ErrorApi } from '../errores.js';

export const MAX_BYTES_DOCUMENTO = 5 * 1024 * 1024; // 5 MB por archivo
export const MAX_DOCUMENTOS_POR_REGISTRO = 30;

const ZIP = [0x50, 0x4b, 0x03, 0x04];
const OLE = [0xd0, 0xcf, 0x11, 0xe0];

// extensión → tipo MIME y primeros bytes que debe tener el archivo (así no basta con renombrar un .exe a .pdf).
const TIPOS = {
  pdf: { mime: 'application/pdf', inicio: [0x25, 0x50, 0x44, 0x46] },
  png: { mime: 'image/png', inicio: [0x89, 0x50, 0x4e, 0x47] },
  jpg: { mime: 'image/jpeg', inicio: [0xff, 0xd8, 0xff] },
  jpeg: { mime: 'image/jpeg', inicio: [0xff, 0xd8, 0xff] },
  docx: { mime: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', inicio: ZIP },
  xlsx: { mime: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', inicio: ZIP },
  doc: { mime: 'application/msword', inicio: OLE },
  xls: { mime: 'application/vnd.ms-excel', inicio: OLE },
};

export const EXTENSIONES_PERMITIDAS = Object.keys(TIPOS);

// Deja un nombre de archivo seguro: sin rutas, sin caracteres de control y de largo razonable.
export function limpiarNombre(crudo) {
  let nombre = String(crudo ?? '');
  try { nombre = decodeURIComponent(nombre); } catch { /* se usa tal cual */ }
  nombre = nombre.replace(/[\\/]+/g, '_').replace(/[\u0000-\u001f\u007f<>:"|?*]/g, '').trim();
  if (nombre.length > 150) {
    const punto = nombre.lastIndexOf('.');
    const ext = punto > 0 ? nombre.slice(punto) : '';
    nombre = nombre.slice(0, 150 - ext.length) + ext;
  }
  return nombre;
}

// Devuelve { nombre, mime } o lanza un error 400 explicando qué está mal.
export function validarArchivo(nombreCrudo, buffer) {
  const nombre = limpiarNombre(nombreCrudo);
  if (!nombre) throw new ErrorApi(400, 'El archivo no tiene nombre.');
  if (!Buffer.isBuffer(buffer) || buffer.length === 0) throw new ErrorApi(400, 'No llegó ningún archivo o está vacío.');
  if (buffer.length > MAX_BYTES_DOCUMENTO) throw new ErrorApi(413, `El archivo pesa demasiado. El máximo es ${MAX_BYTES_DOCUMENTO / 1024 / 1024} MB.`);

  const ext = nombre.includes('.') ? nombre.split('.').pop().toLowerCase() : '';
  const tipo = TIPOS[ext];
  if (!tipo) throw new ErrorApi(400, `Tipo de archivo no permitido. Sube PDF, imágenes (PNG o JPG), Word o Excel.`);
  if (!tipo.inicio.every((byte, i) => buffer[i] === byte)) throw new ErrorApi(400, `El contenido no corresponde a un archivo .${ext} válido.`);
  return { nombre, mime: tipo.mime };
}
