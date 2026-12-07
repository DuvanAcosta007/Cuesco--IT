-- El nombre de usuario distingue mayúsculas y minúsculas: «Duvan» y «duvan» son usuarios distintos.
DROP INDEX IF EXISTS usuarios_usuario_uq;
CREATE UNIQUE INDEX usuarios_usuario_uq ON usuarios (usuario);
