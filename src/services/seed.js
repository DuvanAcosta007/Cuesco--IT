// Datos de demostración. Se usan solo mientras no existan datos guardados.
// Cuando haya backend, esta información vendrá de la base de datos.

export const SEED = {
  usuarios: [
    {
      id: 1,
      nombre: 'Duvan Acosta',
      usuario: 'admin',
      cedula: '1000000000',
      cargo: 'Administrador de sistemas',
      rol: 'admin',
      // sha256('admin:admin123') — clave de demostración
      claveHash: 'bf6b5bdb74c79ece9fc0ad0ac9fb0359f9555d4f35a83b2e6ec69ae99e09603d',
    },
  ],

  equipos: [
    { id: 1, tipo: 'Otro', marca: 'Mettler Toledo', modelo: 'IND570', serie: 'MT-IND570-0231', area: 'Báscula', responsable: '', estado: 'En mantenimiento', fechaIngreso: '2025-02-10', obs: 'Báscula principal de recepción de fruto.' },
    { id: 2, tipo: 'Laptop', marca: 'Dell', modelo: 'Latitude 5440', serie: 'DL-5440-8841', ram: '16 GB', almacenamiento: 'SSD 512 GB', area: 'Administración', responsable: 'Marcela Torres', estado: 'Asignado', fechaIngreso: '2025-06-18', obs: '' },
    { id: 3, tipo: 'Impresora', marca: 'Zebra', modelo: 'ZT411', serie: 'ZB-ZT411-1190', area: 'Laboratorio', responsable: '', estado: 'Disponible', fechaIngreso: '2024-11-05', obs: 'Impresora de etiquetas de muestras.' },
    { id: 4, tipo: 'PC de mesa', marca: 'HP', modelo: 'ProDesk 400 G9', serie: 'HP-PD400-5521', ram: '8 GB', almacenamiento: 'SSD 256 GB', area: 'Laboratorio', responsable: 'Andrés Gómez', estado: 'Asignado', fechaIngreso: '2025-03-22', obs: '' },
    { id: 5, tipo: 'Teléfono', marca: 'Motorola', modelo: 'DEP450', serie: 'MT-DEP450-3302', telefono: '3105550142', area: 'Extracción', responsable: '', estado: 'Disponible', fechaIngreso: '2024-08-14', obs: '' },
    { id: 6, tipo: 'Otro', marca: 'TP-Link', modelo: 'TL-SG1024', serie: 'TP-SG1024-7710', area: 'Sistemas', responsable: '', estado: 'En mantenimiento', fechaIngreso: '2024-05-30', obs: 'Switch del cuarto de comunicaciones.' },
    { id: 7, tipo: 'Tablet', marca: 'Samsung', modelo: 'Galaxy Tab A9', serie: 'SM-TABA9-4417', telefono: '3105550187', area: 'Calderas', responsable: '', estado: 'Disponible', fechaIngreso: '2025-09-02', obs: 'Para registro de rondas.' },
    { id: 8, tipo: 'Impresora', marca: 'HP', modelo: 'LaserJet 1020', serie: 'HP-LJ1020-0042', area: 'Almacén', responsable: '', estado: 'Dado de baja', fechaIngreso: '2019-01-15', obs: 'Dada de baja por obsolescencia.' },
  ],

  actas: [
    { id: 1, tipo: 'Entrega', colaborador: 'Marcela Torres', cedula: '1118567890', area: 'Administración', cargo: 'Auxiliar contable', equipoId: 2, dispositivo: 'Laptop', modelo: 'Dell Latitude 5440', serie: 'DL-5440-8841', ram: '16 GB', almacenamiento: 'SSD 512 GB', obs: 'Entrega con cargador y maletín.', tecnico: 'Duvan Acosta', fecha: '2026-11-03T15:10:00.000Z', firmada: true, fechaFirma: '2026-11-03T15:40:00.000Z' },
    { id: 2, tipo: 'Entrega', colaborador: 'Andrés Gómez', cedula: '74321456', area: 'Laboratorio', cargo: 'Analista de laboratorio', equipoId: 4, dispositivo: 'PC de mesa', modelo: 'HP ProDesk 400 G9', serie: 'HP-PD400-5521', ram: '8 GB', almacenamiento: 'SSD 256 GB', obs: 'Incluye teclado y mouse.', tecnico: 'Duvan Acosta', fecha: '2026-11-20T14:05:00.000Z', firmada: false, fechaFirma: null },
  ],

  ordenes: [
    { id: 1, equipoId: 1, equipo: 'Otro Mettler Toledo IND570', serie: 'MT-IND570-0231', tipo: 'Preventivo', area: 'Báscula', desc: 'Calibración de celdas y limpieza de puertos RS232.', estado: 'En proceso', fecha: '2026-11-25T13:00:00.000Z', fechaCierre: null, tecnico: 'Duvan Acosta' },
    { id: 2, equipoId: 3, equipo: 'Impresora Zebra ZT411', serie: 'ZB-ZT411-1190', tipo: 'Correctivo', area: 'Laboratorio', desc: 'Cabezal térmico sin imprimir; se reemplazó y se calibró.', estado: 'Cerrada', fecha: '2026-11-10T16:20:00.000Z', fechaCierre: '2026-11-12T19:45:00.000Z', tecnico: 'Duvan Acosta' },
    { id: 3, equipoId: 6, equipo: 'Otro TP-Link TL-SG1024', serie: 'TP-SG1024-7710', tipo: 'Preventivo', area: 'Sistemas', desc: 'Revisión de puertos y actualización de firmware.', estado: 'Abierta', fecha: '2026-11-28T12:30:00.000Z', fechaCierre: null, tecnico: 'Duvan Acosta' },
  ],
};
