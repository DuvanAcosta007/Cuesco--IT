import logoEstero from '../assets/logo-estero.webp';
import { codigoActa, esc, fmt, textoAccesorio } from './helpers';
import { estadoFirma } from './firma';
import { firmaDelTecnico } from './firmaTecnico';
import { esCambio } from './cambios';

// Abre una ventana con el acta lista para imprimir o guardar como PDF.
// Devuelve false si el navegador bloqueó la ventana emergente.
// "fuente" puede ser el acta o una promesa que la entregue (con la firma): la ventana se abre ya, dentro del clic.
export function imprimirActa(fuente) {
  const ventana = window.open('', '_blank', 'width=820,height=980');
  if (!ventana) return false;
  Promise.resolve(fuente).then((acta) => escribir(ventana, acta)).catch(() => ventana.close());
  return true;
}

function escribir(ventana, acta) {
  // La firma digital solo se imprime cuando IT la verificó.
  const conFirma = estadoFirma(acta) === 'verificada' && acta.firma;
  const firma = conFirma ? `<img src="${acta.firma}" alt="Firma" style="max-height:70px;max-width:100%;display:block;margin:-76px auto 6px">` : '';
  const verificada = conFirma ? `<br><span style="font-size:10px;color:#64748b">Firma verificada por ${esc(acta.verificadaPor)} el ${esc(fmt(acta.fechaVerificacion))}</span>` : '';

  const firmaTec = firmaDelTecnico(acta.tecnico);
  const firmaTecnico = firmaTec ? `<img src="${esc(new URL(firmaTec, window.location.href).href)}" alt="Firma del técnico" style="max-height:56px;max-width:90%;display:block;margin:-62px auto 6px">` : '';

  // El acta de cambio de accesorio sale como una entrega del accesorio nuevo: sin motivo ni destino (eso queda solo en la página).
  const cambio = esCambio(acta);
  const fila = (k, v, clase = '') => `<tr class="${clase}"><th>${esc(k)}</th><td>${esc(v) || '—'}</td></tr>`;
  const logo = new URL(logoEstero, window.location.href).href;

  ventana.document.write(`<!doctype html>
<html lang="es"><head><meta charset="utf-8"><title>${esc(codigoActa(acta.id))}</title>
<style>
  body{font-family:Arial,Helvetica,sans-serif;color:#0f172a;margin:40px;font-size:14px}
  header{display:flex;justify-content:space-between;align-items:center;border-bottom:3px solid #065f46;padding-bottom:12px;margin-bottom:24px}
  header img{height:64px} h2{font-size:13px;text-transform:uppercase;letter-spacing:.08em;color:#065f46;margin:24px 0 8px}
  table{width:100%;border-collapse:collapse} th{text-align:left;width:32%;background:#f1f5f9} th,td{border:1px solid #cbd5e1;padding:8px 10px}
  .firmas{display:flex;gap:48px;margin-top:80px} .firmas div{flex:1;border-top:1px solid #0f172a;padding-top:6px;text-align:center;font-size:12px}
  tr.host th,tr.host td{background:#ecfdf5;border-color:#6ee7b7} tr.host td{font-family:Consolas,monospace;font-weight:bold;color:#065f46;letter-spacing:.04em}
  .nota{margin-top:32px;font-size:11px;color:#64748b}
  .pie{margin-top:18px;border-top:1px solid #cbd5e1;padding-top:6px;text-align:center;font-size:10px;color:#64748b}
  @media print{body{margin:16mm}}
</style></head><body>
<header><img src="${esc(logo)}" alt="Extractora El Estero">
<div style="text-align:right"><strong style="font-size:17px;color:#065f46">${esc(codigoActa(acta.id))}</strong><br>${esc(fmt(acta.fecha))}<br>${cambio ? 'Acta de entrega de accesorio' : `Acta de ${esc(acta.tipo.toLowerCase())} de equipos`}</div></header>
<h2>1. Datos del colaborador</h2>
<table>${fila('Nombre', acta.colaborador)}${fila('Cédula', acta.cedula)}${fila('Área', acta.area)}${fila('Cargo', acta.cargo)}</table>
<h2>2. ${cambio ? 'Equipo principal' : 'Datos del equipo'}</h2>
<table>${fila('Dispositivo', acta.dispositivo)}${fila('Marca y modelo', acta.modelo)}${fila('Serial', acta.serie)}${acta.ram || acta.almacenamiento ? fila('Memoria RAM', acta.ram) + fila('Almacenamiento', acta.almacenamiento) : ''}${acta.hostname ? fila('Hostname asignado', acta.hostname, 'host') : ''}</table>
${acta.accesorios?.length ? `<h2>3. ${cambio ? 'Accesorio entregado' : 'Accesorios incluidos con el equipo'}</h2>
<table>${acta.accesorios.map((a) => fila(a.tipo, textoAccesorio(a))).join('')}</table>
<h2>4. Observaciones y estado del equipo</h2>` : '<h2>3. Observaciones y estado del equipo</h2>'}
<table><tr><td style="height:70px">${esc(acta.obs) || 'Sin observaciones.'}</td></tr></table>
<div class="firmas"><div>${firmaTecnico}Técnico responsable<br><strong>${esc(acta.tecnico)}</strong></div><div>${firma}Colaborador<br><strong>${esc(acta.colaborador)}</strong>${verificada}</div></div>
<p class="nota">${cambio ? 'El colaborador declara recibir el accesorio descrito en buen estado y se compromete' : 'El colaborador declara recibir/devolver el equipo descrito en el estado indicado y se compromete'} a su cuidado y uso exclusivo para fines laborales.</p>
<div class="pie">Extractora El Estero · Transformando el campo en energía · Documento generado por CuescoIT PALMA</div>
<script>window.onload=function(){window.focus();window.print();}</script>
</body></html>`);
  ventana.document.close();
}
