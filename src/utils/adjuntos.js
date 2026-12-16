import { subirDocumento } from '../services/data';

// Sube los archivos elegidos a un equipo o acta ya guardado. Devuelve cuántos se subieron bien.
export async function subirAdjuntos(entidad, id, archivos, notificar) {
  let subidos = 0;
  for (const archivo of archivos) {
    const r = await subirDocumento(entidad, id, archivo);
    if (r.ok) subidos += 1;
    else notificar(r.error, 'error');
  }
  return subidos;
}
