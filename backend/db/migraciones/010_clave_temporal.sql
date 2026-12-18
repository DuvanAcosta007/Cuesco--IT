-- Contraseña temporal: cuando el superadministrador restablece la contraseña de otra persona, esa persona
-- debe cambiarla al entrar (la página la lleva a «Mi cuenta» hasta que lo haga).
ALTER TABLE usuarios ADD COLUMN debe_cambiar_clave BOOLEAN NOT NULL DEFAULT FALSE;
