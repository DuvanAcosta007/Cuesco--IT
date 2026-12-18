import { MODO_API } from '../services/api';
// Módulos del sistema: única fuente para el encabezado, el pie de página y cualquier menú.
export const MODULOS = [
  { ruta: 'dashboard', texto: 'Dashboard' },
  { ruta: 'equipos', texto: 'Equipos' },
  { ruta: 'actas', texto: 'Actas' },
  { ruta: 'mantenimientos', texto: 'Mantenimientos' },
];

// Solo el superadministrador ve «Usuarios» (aprobar cuentas nuevas y administrar al equipo). «Eliminaciones» aparece con el servidor
// (modo demostración solo tiene superadministrador, que borra directamente).
export const modulosDe = (usuario) => {
  const extra = [];
  if (MODO_API) extra.push({ ruta: 'eliminaciones', texto: 'Eliminaciones' });
  if (usuario?.rol === 'superadmin') extra.push({ ruta: 'usuarios', texto: 'Usuarios' });
  return [...MODULOS, ...extra];
};
