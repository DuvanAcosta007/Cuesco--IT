import express, { Router } from 'express';
import { consulta } from '../db.js';
import { conflicto, noEncontrado } from '../errores.js';
import { registrar } from '../servicios/bitacora.js';
import { modeloDocumento } from '../servicios/modelos.js';
import { MAX_BYTES_DOCUMENTO, MAX_DOCUMENTOS_POR_REGISTRO, validarArchivo } from '../servicios/documentos.js';
import { idSchema } from '../validacion.js';

// Documentos adjuntos (PDF, imágenes, Word, Excel) de un equipo o de un acta.
//   GET    /api/documentos/equipo/:id   y   /api/documentos/acta/:id   → lista (sin el contenido)
//   POST   /api/documentos/equipo/:id   y   /api/documentos/acta/:id   → sube un archivo (cuerpo = el archivo; nombre en X-Nombre-Archivo)
//   GET    /api/documentos/:id                                          → descarga
//   DELETE /api/documentos/:id                                          → elimina
export const rutasDocumentos = Router();

const ENTIDADES = {
  equipo: { tabla: 'equipos', columna: 'equipo_id', nombre: 'El equipo' },
  acta: { tabla: 'actas', columna: 'acta_id', nombre: 'El acta' },
};

const COLUMNAS = 'id, equipo_id, acta_id, nombre, tipo_mime, tamano, subido_por, creado_en';
const cuerpoArchivo = express.raw({ type: 'application/octet-stream', limit: MAX_BYTES_DOCUMENTO });

for (const [clave, { tabla, columna, nombre }] of Object.entries(ENTIDADES)) {
  rutasDocumentos.get(`/${clave}/:id`, async (req, res) => {
    const id = idSchema.parse(req.params.id);
    const { rows } = await consulta(`SELECT ${COLUMNAS} FROM documentos WHERE ${columna} = $1 ORDER BY creado_en DESC, id DESC`, [id]);
    res.json(rows.map(modeloDocumento));
  });

  rutasDocumentos.post(`/${clave}/:id`, cuerpoArchivo, async (req, res) => {
    const id = idSchema.parse(req.params.id);
    const { nombre: nombreArchivo, mime } = validarArchivo(req.get('x-nombre-archivo'), req.body);

    const existe = await consulta(`SELECT id FROM ${tabla} WHERE id = $1`, [id]);
    if (!existe.rows[0]) throw noEncontrado(nombre);
    const { rows: cuenta } = await consulta(`SELECT count(*)::int AS n FROM documentos WHERE ${columna} = $1`, [id]);
    if (cuenta[0].n >= MAX_DOCUMENTOS_POR_REGISTRO) throw conflicto(`Ya hay ${MAX_DOCUMENTOS_POR_REGISTRO} documentos cargados aquí. Elimina alguno antes de subir otro.`);

    const { rows } = await consulta(
      `INSERT INTO documentos (${columna}, nombre, tipo_mime, tamano, contenido, subido_por_id, subido_por)
       VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING ${COLUMNAS}`,
      [id, nombreArchivo, mime, req.body.length, req.body, req.usuario.id, req.usuario.nombre],
    );
    await registrar({ usuario: req.usuario, accion: 'documento_subido', entidad: clave, entidadId: id, detalle: { nombre: nombreArchivo, tamano: req.body.length }, ip: req.ip });
    res.status(201).json(modeloDocumento(rows[0]));
  });
}

rutasDocumentos.get('/:id', async (req, res) => {
  const id = idSchema.parse(req.params.id);
  const { rows } = await consulta('SELECT nombre, tipo_mime, contenido FROM documentos WHERE id = $1', [id]);
  const d = rows[0];
  if (!d) throw noEncontrado('El documento');
  // Siempre se descarga (nunca se muestra dentro de la página), y el nombre acepta tildes.
  const simple = d.nombre.replace(/[^\x20-\x7e]/g, '_').replace(/["\\]/g, '_');
  res.set({
    'Content-Type': d.tipo_mime,
    'Content-Length': d.contenido.length,
    'Content-Disposition': `attachment; filename="${simple}"; filename*=UTF-8''${encodeURIComponent(d.nombre)}`,
    'Cache-Control': 'private, no-store',
    'X-Content-Type-Options': 'nosniff',
  });
  res.send(d.contenido);
});

rutasDocumentos.delete('/:id', async (req, res) => {
  const id = idSchema.parse(req.params.id);
  const { rows } = await consulta('DELETE FROM documentos WHERE id = $1 RETURNING nombre, equipo_id, acta_id', [id]);
  if (!rows[0]) throw noEncontrado('El documento');
  const { nombre, equipo_id: equipoId, acta_id: actaId } = rows[0];
  await registrar({ usuario: req.usuario, accion: 'documento_eliminado', entidad: equipoId ? 'equipo' : 'acta', entidadId: equipoId ?? actaId, detalle: { nombre }, ip: req.ip });
  res.json({ ok: true });
});
