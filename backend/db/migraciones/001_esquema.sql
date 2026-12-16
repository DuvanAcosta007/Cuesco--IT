-- CuescoIT PALMA · Esquema inicial (PostgreSQL 14 o superior)
-- Extractora El Estero · inventario técnico, actas con firma y órdenes de mantenimiento.
--
-- Criterios de diseño:
--  * Cada cosa está en su tabla y se conecta con llaves foráneas (un equipo tiene varias actas y órdenes).
--  * Las actas y órdenes guardan una "foto" de los datos del equipo en el momento (serie, modelo): si el equipo
--    cambia después, el documento firmado no cambia.
--  * Un equipo con historial no se borra (ON DELETE RESTRICT): se da de baja.
--  * Los enlaces de firma se guardan como huella (hash); el historial de firmas y la bitácora no se borran.

CREATE TABLE usuarios (
  id            SERIAL PRIMARY KEY,
  nombre        TEXT        NOT NULL,
  usuario       TEXT        NOT NULL,
  cedula        TEXT        NOT NULL,
  cargo         TEXT        NOT NULL DEFAULT '',
  clave_hash    TEXT        NOT NULL,
  activo        BOOLEAN     NOT NULL DEFAULT TRUE,
  creado_en     TIMESTAMPTZ NOT NULL DEFAULT now(),
  ultimo_acceso TIMESTAMPTZ
);
CREATE UNIQUE INDEX usuarios_usuario_uq ON usuarios (lower(usuario));
CREATE UNIQUE INDEX usuarios_cedula_uq  ON usuarios (cedula);

CREATE TABLE equipos (
  id             SERIAL PRIMARY KEY,
  tipo           TEXT        NOT NULL,
  marca          TEXT        NOT NULL,
  modelo         TEXT        NOT NULL,
  serie          TEXT        NOT NULL,
  area           TEXT        NOT NULL,
  responsable    TEXT        NOT NULL DEFAULT '',
  estado         TEXT        NOT NULL DEFAULT 'Disponible'
                 CHECK (estado IN ('Disponible', 'Asignado', 'En mantenimiento', 'Dado de baja')),
  fecha_ingreso  DATE        NOT NULL DEFAULT CURRENT_DATE,
  obs            TEXT        NOT NULL DEFAULT '',
  creado_en      TIMESTAMPTZ NOT NULL DEFAULT now(),
  actualizado_en TIMESTAMPTZ NOT NULL DEFAULT now()
);
-- La serie no se repite (sin importar mayúsculas ni espacios).
CREATE UNIQUE INDEX equipos_serie_uq ON equipos (lower(btrim(serie)));
CREATE INDEX equipos_estado_idx ON equipos (estado);

CREATE TABLE actas (
  id                  SERIAL PRIMARY KEY,
  tipo                TEXT        NOT NULL CHECK (tipo IN ('Entrega', 'Devolución', 'Préstamo temporal')),
  colaborador         TEXT        NOT NULL,
  cedula              TEXT        NOT NULL,
  area                TEXT        NOT NULL,
  cargo               TEXT        NOT NULL DEFAULT '',
  celular             TEXT        NOT NULL DEFAULT '',
  correo              TEXT        NOT NULL DEFAULT '',
  equipo_id           INTEGER     NOT NULL REFERENCES equipos (id) ON DELETE RESTRICT,
  dispositivo         TEXT        NOT NULL,   -- foto del equipo al momento del acta
  modelo              TEXT        NOT NULL,
  serie               TEXT        NOT NULL,
  obs                 TEXT        NOT NULL DEFAULT '',
  tecnico_id          INTEGER     REFERENCES usuarios (id) ON DELETE SET NULL,
  tecnico             TEXT        NOT NULL,   -- nombre de quien la elaboró (se conserva aunque se borre el usuario)
  fecha               TIMESTAMPTZ NOT NULL DEFAULT now(),

  -- Firma: pendiente → por_verificar (el colaborador firmó) → verificada (IT la autorizó) | rechazada
  estado_firma        TEXT        NOT NULL DEFAULT 'pendiente'
                      CHECK (estado_firma IN ('pendiente', 'por_verificar', 'verificada', 'rechazada')),
  firma_imagen        TEXT,                   -- imagen PNG/JPG en data URL
  firma_origen        TEXT        CHECK (firma_origen IN ('dibujada', 'imagen')),
  firma_evidencia     JSONB,                  -- trazos, duración y tipo de puntero del dibujo
  firma_huella        TEXT,                   -- SHA-256 del contenido del acta al firmar
  firma_dispositivo   TEXT,
  firma_ip            TEXT,
  fecha_firma         TIMESTAMPTZ,
  cedula_confirmada   BOOLEAN     NOT NULL DEFAULT FALSE,
  verificada_por      INTEGER     REFERENCES usuarios (id) ON DELETE SET NULL,
  verificada_por_nombre TEXT,
  fecha_verificacion  TIMESTAMPTZ,
  motivo_rechazo      TEXT        NOT NULL DEFAULT ''
);
CREATE INDEX actas_equipo_idx ON actas (equipo_id);
CREATE INDEX actas_estado_firma_idx ON actas (estado_firma);
CREATE INDEX actas_fecha_idx ON actas (fecha DESC);

-- Enlaces de firma. token_hash sirve para encontrar el enlace; token_cifrado (AES-256-GCM) permite
-- volver a mostrarle a IT el mismo enlace sin guardar el token en claro.
CREATE TABLE enlaces_firma (
  id              SERIAL PRIMARY KEY,
  acta_id         INTEGER     NOT NULL REFERENCES actas (id) ON DELETE CASCADE,
  token_hash      TEXT        NOT NULL UNIQUE,
  token_cifrado   TEXT        NOT NULL,
  vence_en        TIMESTAMPTZ NOT NULL,
  bloqueado       BOOLEAN     NOT NULL DEFAULT FALSE,
  intentos_cedula INTEGER     NOT NULL DEFAULT 0,
  creado_por      INTEGER     REFERENCES usuarios (id) ON DELETE SET NULL,
  creado_en       TIMESTAMPTZ NOT NULL DEFAULT now(),
  reemplazado     BOOLEAN     NOT NULL DEFAULT FALSE   -- true cuando IT generó uno nuevo
);
CREATE INDEX enlaces_firma_acta_idx ON enlaces_firma (acta_id);

-- Historial: cada firma recibida y lo que IT decidió. Las firmas rechazadas no se pierden.
CREATE TABLE firmas_historial (
  id               SERIAL PRIMARY KEY,
  acta_id          INTEGER     NOT NULL REFERENCES actas (id) ON DELETE CASCADE,
  firma_imagen     TEXT        NOT NULL,
  origen           TEXT        NOT NULL,
  evidencia        JSONB,
  huella           TEXT,
  dispositivo      TEXT,
  ip               TEXT,
  firmada_en       TIMESTAMPTZ NOT NULL DEFAULT now(),
  resultado        TEXT        NOT NULL DEFAULT 'por_verificar' CHECK (resultado IN ('por_verificar', 'verificada', 'rechazada')),
  motivo           TEXT        NOT NULL DEFAULT '',
  revisada_por     INTEGER     REFERENCES usuarios (id) ON DELETE SET NULL,
  revisada_en      TIMESTAMPTZ
);
CREATE INDEX firmas_historial_acta_idx ON firmas_historial (acta_id);

CREATE TABLE ordenes (
  id           SERIAL PRIMARY KEY,
  equipo_id    INTEGER     REFERENCES equipos (id) ON DELETE RESTRICT,
  equipo       TEXT        NOT NULL,   -- foto del equipo al abrir la orden
  serie        TEXT        NOT NULL,
  tipo         TEXT        NOT NULL CHECK (tipo IN ('Preventivo', 'Correctivo')),
  area         TEXT        NOT NULL,
  descripcion  TEXT        NOT NULL,
  estado       TEXT        NOT NULL DEFAULT 'Abierta' CHECK (estado IN ('Abierta', 'En proceso', 'Cerrada')),
  tecnico_id   INTEGER     REFERENCES usuarios (id) ON DELETE SET NULL,
  tecnico      TEXT        NOT NULL,
  fecha        TIMESTAMPTZ NOT NULL DEFAULT now(),
  fecha_cierre TIMESTAMPTZ
);
CREATE INDEX ordenes_equipo_idx ON ordenes (equipo_id);
CREATE INDEX ordenes_estado_idx ON ordenes (estado);

-- Bitácora: quién hizo qué y cuándo (inicios de sesión, altas, cambios, firmas, borrados).
CREATE TABLE bitacora (
  id         BIGSERIAL PRIMARY KEY,
  usuario_id INTEGER     REFERENCES usuarios (id) ON DELETE SET NULL,
  usuario    TEXT        NOT NULL,           -- nombre o "colaborador (enlace de firma)"
  accion     TEXT        NOT NULL,
  entidad    TEXT        NOT NULL,
  entidad_id INTEGER,
  detalle    JSONB       NOT NULL DEFAULT '{}'::jsonb,
  ip         TEXT,
  creado_en  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX bitacora_fecha_idx ON bitacora (creado_en DESC);
CREATE INDEX bitacora_entidad_idx ON bitacora (entidad, entidad_id);
