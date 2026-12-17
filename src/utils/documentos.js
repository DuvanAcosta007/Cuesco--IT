// Reglas de los documentos que se cargan a equipos y actas (el servidor las vuelve a comprobar).
export const MAX_BYTES = 5 * 1024 * 1024; // 5 MB por archivo
export const MAX_BYTES_DEMO = 1024 * 1024; // en modo demostración se guarda en el navegador: 1 MB
export const EXTENSIONES = ['pdf', 'png', 'jpg', 'jpeg', 'doc', 'docx', 'xls', 'xlsx'];
export const ACEPTAR = EXTENSIONES.map((e) => `.${e}`).join(',');

export const fmtTamano = (bytes) => {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1).replace('.', ',')} MB`;
};

// Devuelve el mensaje de error si el archivo no sirve, o null si está bien.
export function errorArchivo(archivo, maximo = MAX_BYTES) {
  const ext = archivo.name.includes('.') ? archivo.name.split('.').pop().toLowerCase() : '';
  if (!EXTENSIONES.includes(ext)) return `«${archivo.name}»: tipo no permitido. Sube PDF, imágenes (PNG o JPG), Word o Excel.`;
  if (archivo.size === 0) return `«${archivo.name}» está vacío.`;
  if (archivo.size > maximo) return `«${archivo.name}» pesa ${fmtTamano(archivo.size)}. El máximo es ${fmtTamano(maximo)}.`;
  return null;
}

// Qué documentos se pueden ver sin descargarlos: imágenes y PDF. Word y Excel solo se descargan.
const TIPOS_VISIBLES = { pdf: 'application/pdf', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg' };
const extension = (nombre) => (nombre.includes('.') ? nombre.split('.').pop().toLowerCase() : '');
export const tipoVisible = (doc) => TIPOS_VISIBLES[extension(doc.nombre)] ?? null; // tipo MIME o null
export const esPdf = (doc) => extension(doc.nombre) === 'pdf';
// El Blob se vuelve a crear con el tipo que corresponde a la extensión validada, para que el navegador lo muestre como imagen o PDF.
export const blobParaVer = (blob, doc) => new Blob([blob], { type: tipoVisible(doc) ?? 'application/octet-stream' });

// Guarda un Blob con el nombre dado (descarga en el navegador).
export function guardarBlob(blob, nombre) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = nombre;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
