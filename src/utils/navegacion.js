// Módulos del sistema: única fuente para el encabezado, el pie de página y cualquier menú.
export const MODULOS = [
  { ruta: 'dashboard', texto: 'Dashboard' },
  { ruta: 'equipos', texto: 'Equipos' },
  { ruta: 'actas', texto: 'Actas' },
  { ruta: 'mantenimientos', texto: 'Mantenimientos' },
];

// Solo el superadministrador ve «Solicitudes» (aprobar cuentas nuevas).
export const modulosDe = (usuario) => (usuario?.rol === 'superadmin' ? [...MODULOS, { ruta: 'usuarios', texto: 'Solicitudes' }] : MODULOS);
