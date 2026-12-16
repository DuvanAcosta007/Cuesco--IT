-- Especificaciones de los computadores (PC de mesa y Laptop): memoria RAM y almacenamiento, en texto libre (ej.: "16 GB", "SSD 512 GB").
-- En el acta se guarda una copia, igual que el modelo y el serial, para que el acta firmada no cambie si luego se amplía el equipo.
ALTER TABLE equipos ADD COLUMN ram TEXT NOT NULL DEFAULT '';
ALTER TABLE equipos ADD COLUMN almacenamiento TEXT NOT NULL DEFAULT '';
ALTER TABLE actas ADD COLUMN ram TEXT NOT NULL DEFAULT '';
ALTER TABLE actas ADD COLUMN almacenamiento TEXT NOT NULL DEFAULT '';
