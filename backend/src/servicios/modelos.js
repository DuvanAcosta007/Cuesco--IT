// Convierte filas de la base de datos (snake_case) al formato que usa el frontend (camelCase).

const iso = (f) => (f ? new Date(f).toISOString() : null);

export const modeloUsuario = (u) => ({ id: u.id, nombre: u.nombre, usuario: u.usuario, cargo: u.cargo, cedula: u.cedula, rol: u.rol, estado: u.estado, creadoEn: iso(u.creado_en), ultimoAcceso: iso(u.ultimo_acceso), debeCambiarClave: u.debe_cambiar_clave === true });

export const modeloEquipo = (e) => ({
  id: e.id, tipo: e.tipo, marca: e.marca, modelo: e.modelo, serie: e.serie, area: e.area, responsable: e.responsable,
  estado: e.estado, fechaIngreso: e.fecha_ingreso, obs: e.obs, telefono: e.telefono, ram: e.ram, almacenamiento: e.almacenamiento, hostname: e.hostname,
});

// "conFirma" incluye la imagen de la firma (pesada): solo se pide en el detalle del acta.
export const modeloActa = (a, { conFirma = false } = {}) => ({
  id: a.id, tipo: a.tipo, colaborador: a.colaborador, cedula: a.cedula, area: a.area, cargo: a.cargo,
  celular: a.celular, correo: a.correo, equipoId: a.equipo_id, dispositivo: a.dispositivo, modelo: a.modelo, serie: a.serie, ram: a.ram, almacenamiento: a.almacenamiento, hostname: a.hostname,
  obs: a.obs, tecnico: a.tecnico, fecha: iso(a.fecha), accesorios: a.accesorios ?? [],
  estadoFirma: a.estado_firma, firmada: a.estado_firma === 'verificada',
  tieneFirma: Boolean(a.tiene_firma ?? a.firma_imagen),
  firmaOrigen: a.firma_origen, firmaEvidencia: a.firma_evidencia, firmaHuella: a.firma_huella, firmaDispositivo: a.firma_dispositivo,
  cedulaConfirmada: a.cedula_confirmada, fechaFirma: iso(a.fecha_firma),
  verificadaPor: a.verificada_por_nombre, fechaVerificacion: iso(a.fecha_verificacion), motivoRechazo: a.motivo_rechazo,
  bloqueado: Boolean(a.enlace_bloqueado),
  actaOrigenId: a.acta_origen_id ?? null, cambio: a.cambio ?? null,
  ...(conFirma ? { firma: a.firma_imagen } : {}),
});

export const modeloOrden = (o) => ({
  id: o.id, equipoId: o.equipo_id, equipo: o.equipo, serie: o.serie, tipo: o.tipo, area: o.area, desc: o.descripcion,
  estado: o.estado, fecha: iso(o.fecha), fechaCierre: iso(o.fecha_cierre), tecnico: o.tecnico,
});

export const modeloBitacora = (b) => ({ id: Number(b.id), usuario: b.usuario, accion: b.accion, entidad: b.entidad, entidadId: b.entidad_id, detalle: b.detalle, fecha: iso(b.creado_en) });

export const modeloDocumento = (d) => ({
  id: d.id, entidad: d.equipo_id ? 'equipo' : 'acta', entidadId: d.equipo_id ?? d.acta_id, nombre: d.nombre, tipo: d.tipo_mime,
  tamano: d.tamano, subidoPor: d.subido_por, creadoEn: iso(d.creado_en),
});

export const modeloSolicitud = (s) => ({
  id: s.id, entidad: s.entidad, entidadId: s.entidad_id, descripcion: s.descripcion, motivo: s.motivo,
  solicitadoPor: s.solicitado_por, solicitadoPorId: s.solicitado_por_id, solicitadoEn: iso(s.solicitado_en),
  estado: s.estado, resueltoPor: s.resuelto_por, resueltoEn: iso(s.resuelto_en), nota: s.nota,
});
