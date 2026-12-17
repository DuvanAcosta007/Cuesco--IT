import logoEstero from '../assets/logo-estero.webp';
import { codigoActa, fmt, textoAccesorio } from './helpers';
import { estadoFirma } from './firma';
import { firmaDelTecnico } from './firmaTecnico';
import { esCambio } from './cambios';

// Descarga el acta como un archivo PDF (sin abrir la ventana de impresión), para entregársela al colaborador como evidencia.
// "fuente" puede ser el acta o una promesa que la entregue (con la firma verificada). La librería se carga solo al usarla.
const VERDE = [6, 95, 70];
const GRIS = [100, 116, 139];

const cargarImagen = (src) => new Promise((res, rej) => {
  const img = new Image();
  img.onload = () => res(img);
  img.onerror = rej;
  img.src = src;
});

// El logo está en webp: se pasa a PNG para el PDF.
async function logoPng() {
  const img = await cargarImagen(logoEstero);
  const c = document.createElement('canvas');
  c.width = img.naturalWidth;
  c.height = img.naturalHeight;
  c.getContext('2d').drawImage(img, 0, 0);
  return { data: c.toDataURL('image/png'), w: c.width, h: c.height };
}

export const nombreArchivoActa = (acta) =>
  `${codigoActa(acta.id)} - ${acta.colaborador}`.replace(/[\\/:*?"<>|]+/g, ' ').replace(/\s+/g, ' ').trim() + '.pdf';

export async function descargarActaPdf(fuente) {
  const [acta, { jsPDF }, logo] = await Promise.all([Promise.resolve(fuente), import('jspdf'), logoPng()]);
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  // El acta de cambio de accesorio sale como una entrega del accesorio nuevo: sin motivo ni destino (eso queda solo en la página).
  const cambio = esCambio(acta);
  const MARGEN = 16;
  const ANCHO = 210 - MARGEN * 2;
  const ETQ = 56; // ancho de la columna de etiquetas
  let y = 14;

  const hoja = () => { doc.addPage(); y = 16; };
  const asegurar = (alto) => { if (y + alto > 280) hoja(); };

  // Encabezado: logo a la izquierda; código, fecha y tipo a la derecha.
  const altoLogo = 17;
  doc.addImage(logo.data, 'PNG', MARGEN, y, altoLogo * (logo.w / logo.h), altoLogo);
  doc.setTextColor(...VERDE).setFont('helvetica', 'bold').setFontSize(15).text(codigoActa(acta.id), 210 - MARGEN, y + 5, { align: 'right' });
  doc.setTextColor(15, 23, 42).setFont('helvetica', 'normal').setFontSize(9.5);
  doc.text(fmt(acta.fecha), 210 - MARGEN, y + 10.5, { align: 'right' });
  doc.text(cambio ? 'Acta de entrega de accesorio' : `Acta de ${acta.tipo.toLowerCase()} de equipos`, 210 - MARGEN, y + 15.5, { align: 'right' });
  y += altoLogo + 4;
  doc.setDrawColor(...VERDE).setLineWidth(0.9).line(MARGEN, y, 210 - MARGEN, y);
  y += 8;

  const titulo = (t) => {
    asegurar(16);
    doc.setTextColor(...VERDE).setFont('helvetica', 'bold').setFontSize(9.5).text(t.toUpperCase(), MARGEN, y, { charSpace: 0.4 });
    y += 3;
  };

  // Tabla de dos columnas (etiqueta / valor) con bordes finos. "resaltar" pinta la fila de verde (hostname).
  const tabla = (filas) => {
    doc.setFontSize(10);
    for (const [k, v, resaltar] of filas) {
      doc.setFont(resaltar ? 'courier' : 'helvetica', resaltar ? 'bold' : 'normal');
      const lineas = doc.splitTextToSize(String(v || '—'), ANCHO - ETQ - 6);
      const alto = Math.max(8, lineas.length * 4.6 + 3.4);
      asegurar(alto);
      doc.setDrawColor(203, 213, 225).setLineWidth(0.2);
      doc.setFillColor(...(resaltar ? [236, 253, 245] : [241, 245, 249])).rect(MARGEN, y, ETQ, alto, 'FD');
      doc.setFillColor(...(resaltar ? [236, 253, 245] : [255, 255, 255])).rect(MARGEN + ETQ, y, ANCHO - ETQ, alto, 'FD');
      doc.setTextColor(15, 23, 42).setFont('helvetica', 'bold').text(k, MARGEN + 3, y + 5.4);
      doc.setTextColor(...(resaltar ? VERDE : [15, 23, 42])).setFont(resaltar ? 'courier' : 'helvetica', resaltar ? 'bold' : 'normal');
      doc.text(lineas, MARGEN + ETQ + 3, y + 5.4);
      y += alto;
    }
    y += 6;
  };

  titulo('1. Datos del colaborador');
  tabla([['Nombre', acta.colaborador], ['Cédula', acta.cedula], ['Área', acta.area], ['Cargo', acta.cargo]]);

  titulo(cambio ? '2. Equipo principal' : '2. Datos del equipo');
  const equipo = [['Dispositivo', acta.dispositivo], ['Marca y modelo', acta.modelo], ['Serial', acta.serie]];
  if (acta.ram || acta.almacenamiento) equipo.push(['Memoria RAM', acta.ram], ['Almacenamiento', acta.almacenamiento]);
  if (acta.hostname) equipo.push(['Hostname asignado', acta.hostname, true]);
  tabla(equipo);

  let n = 3;
  if (acta.accesorios?.length) {
    titulo(`${n++}. ${cambio ? 'Accesorio entregado' : 'Accesorios incluidos con el equipo'}`);
    tabla(acta.accesorios.map((a) => [a.tipo, textoAccesorio(a)]));
  }
  titulo(`${n}. Observaciones y estado del equipo`);
  doc.setFont('helvetica', 'normal').setFontSize(10);
  const obs = doc.splitTextToSize(acta.obs || 'Sin observaciones.', ANCHO - 6);
  const altoObs = Math.max(16, obs.length * 4.6 + 6);
  asegurar(altoObs);
  doc.setDrawColor(203, 213, 225).rect(MARGEN, y, ANCHO, altoObs);
  doc.setTextColor(15, 23, 42).text(obs, MARGEN + 3, y + 6);
  y += altoObs + 18;

  // Firmas. La firma digital solo se imprime cuando IT la verificó.
  asegurar(48);
  const mitad = (ANCHO - 14) / 2;
  const xCol = MARGEN + mitad + 14;
  const conFirma = estadoFirma(acta) === 'verificada' && acta.firma;
  if (conFirma) {
    try {
      const img = await cargarImagen(acta.firma);
      const alto = 18;
      const ancho = Math.min(mitad - 6, alto * (img.naturalWidth / img.naturalHeight));
      doc.addImage(acta.firma, acta.firma.startsWith('data:image/png') ? 'PNG' : 'JPEG', xCol + (mitad - ancho) / 2, y - alto - 1, ancho, alto);
    } catch { /* si la imagen no se puede leer, el PDF sale sin firma en lugar de fallar */ }
  }
  // Firma por defecto del técnico responsable.
  const firmaTec = firmaDelTecnico(acta.tecnico);
  if (firmaTec) {
    try {
      const img = await cargarImagen(firmaTec);
      const alto = 13;
      const ancho = Math.min(mitad - 6, alto * (img.naturalWidth / img.naturalHeight));
      doc.addImage(img, 'PNG', MARGEN + (mitad - ancho) / 2, y - alto - 0.5, ancho, alto);
    } catch { /* sin la imagen, el PDF sale igual */ }
  }
  doc.setDrawColor(15, 23, 42).setLineWidth(0.3).line(MARGEN, y, MARGEN + mitad, y).line(xCol, y, xCol + mitad, y);
  doc.setFontSize(9).setFont('helvetica', 'normal').setTextColor(15, 23, 42);
  doc.text('Técnico responsable', MARGEN + mitad / 2, y + 5, { align: 'center' });
  doc.text('Colaborador', xCol + mitad / 2, y + 5, { align: 'center' });
  doc.setFont('helvetica', 'bold');
  doc.text(acta.tecnico || '', MARGEN + mitad / 2, y + 9.5, { align: 'center' });
  doc.text(doc.splitTextToSize(acta.colaborador, mitad), xCol + mitad / 2, y + 9.5, { align: 'center' });
  y += 14;
  if (conFirma) {
    doc.setFont('helvetica', 'normal').setFontSize(7.5).setTextColor(...GRIS);
    doc.text(`Firma verificada por ${acta.verificadaPor} el ${fmt(acta.fechaVerificacion)}`, xCol + mitad / 2, y, { align: 'center' });
    y += 4;
  }
  y += 6;
  asegurar(14);
  doc.setFont('helvetica', 'normal').setFontSize(8).setTextColor(...GRIS);
  doc.text(doc.splitTextToSize(`${cambio ? 'El colaborador declara recibir el accesorio descrito en buen estado y se compromete' : 'El colaborador declara recibir/devolver el equipo descrito en el estado indicado y se compromete'} a su cuidado y uso exclusivo para fines laborales.`, ANCHO), MARGEN, y);

  // Pie en todas las páginas.
  const paginas = doc.getNumberOfPages();
  for (let i = 1; i <= paginas; i++) {
    doc.setPage(i);
    doc.setDrawColor(203, 213, 225).setLineWidth(0.2).line(MARGEN, 285, 210 - MARGEN, 285);
    doc.setFont('helvetica', 'normal').setFontSize(7.5).setTextColor(...GRIS);
    doc.text('Extractora El Estero · Transformando el campo en energía · Documento generado por CuescoIT PALMA', 105, 289, { align: 'center' });
    if (paginas > 1) doc.text(`${i} de ${paginas}`, 210 - MARGEN, 289, { align: 'right' });
  }

  // Se guarda con un enlace propio: el guardado de la librería pierde el nombre cuando trae tildes (Pérez, Andrés…).
  const url = URL.createObjectURL(doc.output('blob'));
  const enlace = document.createElement('a');
  enlace.href = url;
  enlace.download = nombreArchivoActa(acta);
  document.body.appendChild(enlace);
  enlace.click();
  enlace.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}
