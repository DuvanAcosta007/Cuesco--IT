-- Aprobación de cuentas nuevas.
--  * rol: 'superadmin' aprueba o rechaza las cuentas nuevas; 'admin' tiene el mismo acceso al resto del sistema.
--  * estado: una cuenta nueva queda 'pendiente' y no puede entrar hasta que el superadmin la apruebe.
ALTER TABLE usuarios
  ADD COLUMN rol          TEXT        NOT NULL DEFAULT 'admin'  CHECK (rol IN ('superadmin', 'admin')),
  ADD COLUMN estado       TEXT        NOT NULL DEFAULT 'activo' CHECK (estado IN ('pendiente', 'activo', 'rechazado')),
  ADD COLUMN aprobado_por INTEGER     REFERENCES usuarios (id) ON DELETE SET NULL,
  ADD COLUMN aprobado_en  TIMESTAMPTZ;

-- Las cuentas que ya existían quedan activas; la primera (la del administrador inicial) pasa a ser superadmin.
UPDATE usuarios SET rol = 'superadmin' WHERE id = (SELECT min(id) FROM usuarios);

CREATE INDEX usuarios_estado_idx ON usuarios (estado);
