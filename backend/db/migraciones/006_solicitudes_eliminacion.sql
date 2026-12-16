-- Solicitudes de eliminación: un colaborador (rol "admin") no borra equipos ni actas directamente;
-- pide la eliminación con un motivo y el superadministrador la aprueba o la rechaza.
CREATE TABLE solicitudes_eliminacion (
  id                SERIAL      PRIMARY KEY,
  entidad           TEXT        NOT NULL CHECK (entidad IN ('equipo', 'acta')),
  entidad_id        INTEGER     NOT NULL,
  descripcion       TEXT        NOT NULL,   -- "foto" de lo que se pidió borrar (el registro puede desaparecer después)
  motivo            TEXT        NOT NULL,
  solicitado_por_id INTEGER     REFERENCES usuarios (id) ON DELETE SET NULL,
  solicitado_por    TEXT        NOT NULL,
  solicitado_en     TIMESTAMPTZ NOT NULL DEFAULT now(),
  estado            TEXT        NOT NULL DEFAULT 'pendiente' CHECK (estado IN ('pendiente', 'aprobada', 'rechazada', 'anulada')),
  resuelto_por_id   INTEGER     REFERENCES usuarios (id) ON DELETE SET NULL,
  resuelto_por      TEXT,
  resuelto_en       TIMESTAMPTZ,
  nota              TEXT        NOT NULL DEFAULT ''
);
-- Solo una solicitud pendiente por equipo o acta.
CREATE UNIQUE INDEX solicitudes_eliminacion_pendiente_uq ON solicitudes_eliminacion (entidad, entidad_id) WHERE estado = 'pendiente';
CREATE INDEX solicitudes_eliminacion_estado_idx ON solicitudes_eliminacion (estado, solicitado_en DESC);
