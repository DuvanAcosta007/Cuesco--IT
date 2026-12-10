-- Documentos adjuntos y teléfono de los equipos.
--  * equipos.telefono: número de la línea (solo se usa en Teléfono y Tablet; en los demás queda vacío).
--  * documentos: archivos (PDF, imágenes, Word, Excel) asociados a un equipo o a un acta. Se guardan en la propia
--    base de datos (BYTEA), así van incluidos en las copias de seguridad. Un documento pertenece a UN equipo o a UN acta.
ALTER TABLE equipos ADD COLUMN telefono TEXT NOT NULL DEFAULT '';

CREATE TABLE documentos (
  id            SERIAL PRIMARY KEY,
  equipo_id     INTEGER     REFERENCES equipos (id) ON DELETE CASCADE,
  acta_id       INTEGER     REFERENCES actas (id)   ON DELETE CASCADE,
  nombre        TEXT        NOT NULL,
  tipo_mime     TEXT        NOT NULL,
  tamano        INTEGER     NOT NULL CHECK (tamano > 0),
  contenido     BYTEA       NOT NULL,
  subido_por_id INTEGER     REFERENCES usuarios (id) ON DELETE SET NULL,
  subido_por    TEXT        NOT NULL,   -- nombre de quien lo subió (se conserva aunque se borre el usuario)
  creado_en     TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK ((equipo_id IS NOT NULL)::int + (acta_id IS NOT NULL)::int = 1)
);
CREATE INDEX documentos_equipo_idx ON documentos (equipo_id) WHERE equipo_id IS NOT NULL;
CREATE INDEX documentos_acta_idx   ON documentos (acta_id)   WHERE acta_id IS NOT NULL;
