import firmaDuvan from '../assets/firma-tecnico.png';

const normalizar = (t) => String(t ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

// Firma por defecto del técnico responsable: sale en la impresión y en el PDF de las actas que él crea.
// Se asigna por el nombre del técnico guardado en el acta, así nunca se le pone su firma a las actas de otra persona.
export function firmaDelTecnico(nombre) {
  const n = normalizar(nombre);
  return n.includes('duvan') && n.includes('acosta') ? firmaDuvan : null;
}
