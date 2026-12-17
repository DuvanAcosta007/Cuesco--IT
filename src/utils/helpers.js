// Escapa texto para insertarlo de forma segura en HTML (usado en la impresión de actas).
export const esc = (s) =>
  String(s ?? '').replace(/[&<>'"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export const pad = (n, largo = 4) => String(n).padStart(largo, '0');

export const codigoEquipo = (id) => `EQ-${pad(id)}`;
export const codigoActa = (id) => `ACT-${pad(id)}`;
export const codigoOrden = (id) => `OS-${pad(id)}`;

export const fmt = (d) =>
  d ? new Date(d).toLocaleString('es-CO', { dateStyle: 'short', timeStyle: 'short' }) : '—';

// "Marca Modelo" del equipo sin repetir lo que ya dice el tipo (ej.: tipo "Impresora Epson L3210" → no vuelve a poner "Epson L3210").
export const marcaModelo = (e) => {
  const tipo = norm(e.tipo);
  return [e.marca, e.modelo].filter((t) => t && !tipo.includes(norm(t))).join(' ');
};

// 3134010142 → 313 401 0142
// Texto de un accesorio en el acta: modelo, serial y, si es teléfono o tablet con línea, el número.
export const textoAccesorio = (a) => `${a.modelo} · Serial ${a.serie}${a.telefono ? ` · Línea ${fmtTelefono(a.telefono)}` : ''}`;

export const fmtTelefono = (t) => String(t ?? '').replace(/^(\d{3})(\d{3})(\d{4})$/, '$1 $2 $3');

export const fmtFecha = (d) => (d ? new Date(d).toLocaleDateString('es-CO') : '—');

// Normaliza texto para búsquedas sin importar mayúsculas ni tildes.
export const norm = (s) =>
  String(s ?? '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .trim();

export const coincide = (busqueda, ...campos) => {
  const q = norm(busqueda);
  return !q || campos.some((c) => norm(c).includes(q));
};

// Descarga un CSV compatible con Excel (BOM UTF-8). columnas: [{ clave, titulo }]
export function exportarCSV(nombreArchivo, columnas, filas) {
  const celda = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const lineas = [
    columnas.map((c) => celda(c.titulo)).join(';'),
    ...filas.map((f) => columnas.map((c) => celda(f[c.clave])).join(';')),
  ];
  const blob = new Blob(['﻿' + lineas.join('\r\n')], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${nombreArchivo}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

// Las órdenes antiguas no tenían estado: se consideran abiertas.
export const estadoDe = (orden) => orden.estado ?? 'Abierta';
