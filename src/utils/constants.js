export const ESTADOS_EQUIPO = ['Disponible', 'Asignado', 'En mantenimiento', 'Dado de baja'];

// Equipos que maneja la planta. Los tres últimos de impresión traen marca y modelo ya definidos.
export const TIPOS_EQUIPO = [
  'PC de mesa',
  'Laptop',
  'Mouse',
  'Teclado',
  'Monitor',
  'Cargador de laptop',
  'UPS',
  'Base refrigerante',
  'Impresora Kyocera',
  'Impresora Epson L3210',
  'Escáner Epson DS-790WN',
  'Tablet',
  'Teléfono',
];

// Accesorios que se entregan junto con el equipo principal en un acta (cada uno se elige del inventario, es opcional).
export const ACCESORIOS_POR_TIPO = {
  'PC de mesa': ['Monitor', 'Teclado', 'Mouse'],
  // Los coordinadores reciben combos: la laptop también puede llevar teléfono y tablet en la misma acta (una sola firma).
  Laptop: ['Monitor', 'Teclado', 'Mouse', 'Base refrigerante', 'Teléfono', 'Tablet'],
};

// Estos tipos llevan línea telefónica: piden el número de teléfono (obligatorio).
export const TIPOS_CON_LINEA = ['Teléfono', 'Tablet'];

// Los computadores piden además la memoria RAM y el almacenamiento (opcionales).
export const TIPOS_CON_ESPECIFICACIONES = ['PC de mesa', 'Laptop'];

// Marca y modelo que se rellenan solos al elegir el tipo (se pueden corregir).
export const PREDETERMINADOS_TIPO = {
  'Impresora Kyocera': { marca: 'Kyocera' },
  'Impresora Epson L3210': { marca: 'Epson', modelo: 'L3210' },
  'Escáner Epson DS-790WN': { marca: 'Epson', modelo: 'DS-790WN' },
};

// Lista de tipos para formularios y filtros: la oficial más los que ya existan en el inventario (datos antiguos).
export const tiposConExistentes = (existentes = []) => [...TIPOS_EQUIPO, ...[...new Set(existentes)].filter((t) => t && !TIPOS_EQUIPO.includes(t)).sort()];

// Áreas o dependencias que se manejan por ahora (las que ya existan en equipos o actas antiguas se siguen mostrando).
export const AREAS = [
  'GH',
  'SST',
  'Laboratorio',
  'Gerencia',
  'Oficina principal',
  'Almacén',
  'Biogás',
  'Caldera',
  'Portería',
  'Báscula',
  'Otros',
];
export const areasConExistentes = (existentes = []) => [...AREAS, ...[...new Set(existentes)].filter((a) => a && !AREAS.includes(a)).sort()];

export const TIPOS_ACTA = ['Entrega', 'Devolución', 'Préstamo temporal'];
// Cambio de accesorio: reemplaza un accesorio de un acta ya firmada (con una sola acta nueva).
export const TIPO_CAMBIO = 'Cambio de accesorio';
export const TIPOS_ACTA_TODOS = [...TIPOS_ACTA, TIPO_CAMBIO];
export const MOTIVOS_CAMBIO = ['Se dañó', 'No le gustó o no le sirve', 'Mejora o actualización', 'Otro'];
export const DESTINOS_RETIRADO = ['Disponible', 'En mantenimiento', 'Dado de baja'];
// Destino que se sugiere según el motivo (IT puede cambiarlo).
export const DESTINO_SUGERIDO = { 'Se dañó': 'Dado de baja', 'No le gustó o no le sirve': 'Disponible', 'Mejora o actualización': 'Disponible', Otro: 'Disponible' };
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
  'Cambio de accesorio': 'gris',
};

export const TONO_TIPO_ORDEN = { Preventivo: 'verde', Correctivo: 'rojo' };
export const TONO_ESTADO_ORDEN = { Abierta: 'ambar', 'En proceso': 'azul', Cerrada: 'verde' };

export const ROLES = { superadmin: 'Superadministrador', admin: 'Administrador', tecnico: 'Técnico' };
