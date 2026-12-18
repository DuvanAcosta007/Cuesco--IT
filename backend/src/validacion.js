import { z } from 'zod';

// Texto obligatorio, sin espacios sobrantes.
export const texto = (msg, max = 200) => z.string({ error: msg }).trim().min(1, msg).max(max, `Máximo ${max} caracteres.`);
export const textoOpcional = (max = 500) => z.string().trim().max(max, `Máximo ${max} caracteres.`).default('');

export const TIPOS_ACTA = ['Entrega', 'Devolución', 'Préstamo temporal'];
export const TIPO_CAMBIO = 'Cambio de accesorio';
export const MOTIVOS_CAMBIO = ['Se dañó', 'No le gustó o no le sirve', 'Mejora o actualización', 'Otro'];
export const DESTINOS_RETIRADO = ['Disponible', 'En mantenimiento', 'Dado de baja'];
export const TIPOS_ORDEN = ['Preventivo', 'Correctivo'];
export const ESTADOS_ORDEN = ['Abierta', 'En proceso', 'Cerrada'];
export const ESTADOS_EQUIPO = ['Disponible', 'Asignado', 'En mantenimiento', 'Dado de baja'];

export const cedulaSchema = z.string({ error: 'Escribe la cédula.' }).trim().regex(/^\d{5,12}$/, 'La cédula debe tener entre 5 y 12 dígitos.');
// Mínimo 6 caracteres, con al menos una letra, un número y un símbolo (@, *, #, etc.).
export const MENSAJE_CLAVE = 'La contraseña debe incluir letras, números y un símbolo (por ejemplo @ o *).';
export const esClaveSegura = (c) => c.length >= 6 && /\p{L}/u.test(c) && /\p{N}/u.test(c) && /[^\p{L}\p{N}\s]/u.test(c);
export const claveSchema = z.string({ error: 'Escribe la contraseña.' })
  .min(6, 'La contraseña debe tener mínimo 6 caracteres.')
  .max(100, 'La contraseña es demasiado larga.')
  .refine(esClaveSegura, MENSAJE_CLAVE);
// Nombre de usuario para iniciar sesión (Mi cuenta y la edición del superadministrador).
export const usuarioSchema = z.string({ error: 'Escribe el nombre de usuario.' }).trim()
  .min(3, 'El usuario debe tener mínimo 3 caracteres.').max(30, 'El usuario debe tener máximo 30 caracteres.')
  .regex(/^[A-Za-z0-9._-]+$/, 'Usa solo letras, números, punto, guion o guion bajo (sin espacios).');
export const idSchema = z.coerce.number().int().positive();

// Tipos de equipo que llevan línea telefónica: para ellos el número de teléfono es obligatorio.
export const TIPOS_CON_LINEA = ['Teléfono', 'Tablet'];

// Los computadores llevan memoria RAM y almacenamiento (opcionales; en los demás tipos se guardan vacíos).
export const TIPOS_CON_ESPECIFICACIONES = ['PC de mesa', 'Laptop'];

// Acepta "313 401 0142", "(313) 401-0142" o "+57 313 401 0142"; se guarda solo con los 10 dígitos.
const telefonoSchema = z.string().trim().max(25, 'El teléfono es demasiado largo.').default('').superRefine((v, ctx) => {
  if (v && !/^[\d\s()+-]+$/.test(v)) ctx.addIssue({ code: 'custom', message: 'El teléfono solo puede tener números.' });
});
export const normalizarTelefono = (v) => {
  const d = String(v ?? '').replace(/\D/g, '');
  return d.length === 12 && d.startsWith('57') ? d.slice(2) : d;
};

export const equipoSchema = z.object({
  tipo: texto('Selecciona el tipo.', 60),
  marca: texto('Indica la marca.', 80),
  modelo: texto('Indica el modelo.', 80),
  serie: texto('Indica el serial.', 80),
  telefono: telefonoSchema,
  ram: textoOpcional(40),
  almacenamiento: textoOpcional(60),
  area: texto('Selecciona el área.', 60),
  estado: z.enum(ESTADOS_EQUIPO, { error: 'Estado no válido.' }).default('Disponible'),
  responsable: z.string().trim().max(120).optional(), // sin enviar = no se cambia
  fechaIngreso: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'La fecha de ingreso no es válida.').optional(),
  obs: textoOpcional(1000),
}).superRefine((d, ctx) => {
  if (!TIPOS_CON_LINEA.includes(d.tipo)) return;
  const numero = normalizarTelefono(d.telefono);
  if (!numero) ctx.addIssue({ code: 'custom', path: ['telefono'], message: 'Escribe el número de teléfono.' });
  else if (!/^\d{10}$/.test(numero)) ctx.addIssue({ code: 'custom', path: ['telefono'], message: 'El teléfono debe tener 10 dígitos.' });
}).transform((d) => {
  const conEspecs = TIPOS_CON_ESPECIFICACIONES.includes(d.tipo);
  return { ...d, telefono: TIPOS_CON_LINEA.includes(d.tipo) ? normalizarTelefono(d.telefono) : '', ram: conEspecs ? d.ram : '', almacenamiento: conEspecs ? d.almacenamiento : '' };
});

// Hostname de Windows: letras, números y guiones, hasta 15 caracteres (límite de NetBIOS). Se guarda en mayúsculas.
export const hostnameSchema = z.string().trim().max(15, 'El hostname puede tener máximo 15 caracteres.')
  .regex(/^[A-Za-z0-9-]*$/, 'El hostname solo admite letras, números y guiones, sin espacios.')
  .default('').transform((h) => h.toUpperCase());

export const actaSchema = z.object({
  tipo: z.enum(TIPOS_ACTA, { error: 'Tipo de acta no válido.' }),
  colaborador: texto('Indica el nombre del colaborador.', 120),
  cedula: cedulaSchema,
  area: texto('Selecciona el área.', 60),
  cargo: textoOpcional(120),
  equipoId: idSchema.refine(Boolean, 'Selecciona el equipo.'),
  // Obligatorio en Laptop y PC de mesa (lo comprueba la ruta, que conoce el tipo del equipo).
  hostname: hostnameSchema,
  // Accesorios del inventario (teclado, mouse, monitor, base refrigerante) que van en la misma acta.
  accesorios: z.array(idSchema).max(6, 'Demasiados accesorios.').default([]).transform((ids) => [...new Set(ids)]),
  obs: textoOpcional(1000),
  celular: textoOpcional(20),
  correo: z.union([z.literal(''), z.email('El correo no es válido.')]).default(''),
});

// Cambio de un accesorio de un acta ya firmada. Los datos del colaborador y del equipo principal salen del acta original.
export const cambioSchema = z.object({
  actaOrigenId: idSchema,
  retiradoId: idSchema,
  nuevoId: idSchema,
  motivo: z.enum(MOTIVOS_CAMBIO, { error: 'Selecciona el motivo del cambio.' }),
  destino: z.enum(DESTINOS_RETIRADO, { error: 'Indica qué pasa con el accesorio retirado.' }),
  detalle: textoOpcional(500),
});

export const ordenSchema = z.object({
  equipoId: idSchema,
  tipo: z.enum(TIPOS_ORDEN, { error: 'Tipo de orden no válido.' }),
  desc: texto('Describe el trabajo.', 1000),
});

export const FIRMA_MAX_BYTES = 700_000;
export const firmaSchema = z.object({
  cedula: z.string({ error: 'Escribe la cédula.' }),
  firma: z.string({ error: 'Falta la firma.' }).regex(/^data:image\/(png|jpeg);base64,[A-Za-z0-9+/=]+$/, 'La firma debe ser una imagen PNG o JPG.').max(FIRMA_MAX_BYTES, 'La imagen de la firma es demasiado pesada.'),
  origen: z.enum(['dibujada', 'imagen'], { error: 'Origen de la firma no válido.' }),
  evidencia: z.object({
    trazos: z.number().int().min(0).max(500).optional(),
    puntos: z.number().int().min(0).max(100_000).optional(),
    duracionMs: z.number().min(0).max(3_600_000).optional(),
    puntero: z.string().max(20).optional(),
  }).default({}),
  huella: z.string().regex(/^[a-f0-9]{64}$/).nullable().optional(),
});
