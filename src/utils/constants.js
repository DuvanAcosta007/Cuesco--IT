export const ESTADOS_EQUIPO = ['Disponible', 'Asignado', 'En mantenimiento', 'Dado de baja'];

export const TIPOS_EQUIPO = [
  'Laptop',
  'PC de mesa',
  'CPU',
  'Mouse',
  'Teclado',
  'Impresora',
  'Teléfono',
  'Tablet',
  'Base refrigerante',
  'UPS',
  'Otro',
];

// Lista de tipos para formularios y filtros: la oficial más los que ya existan en el inventario (datos antiguos).
export const tiposConExistentes = (existentes = []) => [...TIPOS_EQUIPO, ...[...new Set(existentes)].filter((t) => t && !TIPOS_EQUIPO.includes(t)).sort()];

export const AREAS = [
  'Administración',
  'Almacén',
  'Báscula',
  'Calderas',
  'Esterilización',
  'Extracción',
  'Laboratorio',
  'Sistemas',
  'Otra',
];

export const TIPOS_ACTA = ['Entrega', 'Devolución', 'Préstamo temporal'];
export const TIPOS_ORDEN = ['Preventivo', 'Correctivo'];
export const ESTADOS_ORDEN = ['Abierta', 'En proceso', 'Cerrada'];

// Tonos de color para los Badge
export const TONO_ESTADO_EQUIPO = {
  Disponible: 'verde',
  Asignado: 'azul',
  'En mantenimiento': 'ambar',
  'Dado de baja': 'gris',
};

export const TONO_TIPO_ACTA = {
  Entrega: 'verde',
  Devolución: 'ambar',
  'Préstamo temporal': 'azul',
};

export const TONO_TIPO_ORDEN = { Preventivo: 'verde', Correctivo: 'rojo' };
export const TONO_ESTADO_ORDEN = { Abierta: 'ambar', 'En proceso': 'azul', Cerrada: 'verde' };

export const ROLES = { superadmin: 'Superadministrador', admin: 'Administrador', tecnico: 'Técnico' };
