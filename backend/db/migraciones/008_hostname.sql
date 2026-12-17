-- Hostname (nombre del equipo en la red) de los computadores. El equipo recuerda el último; cada acta guarda el que tenía ese día.
ALTER TABLE equipos ADD COLUMN hostname TEXT NOT NULL DEFAULT '';
ALTER TABLE actas ADD COLUMN hostname TEXT NOT NULL DEFAULT '';
