-- Accesorios que se entregan o devuelven junto con el equipo principal (teclado, mouse, monitor, base refrigerante).
-- Cada uno es un equipo del inventario; en el acta se guarda una "foto" [{ equipoId, tipo, modelo, serie }].
ALTER TABLE actas ADD COLUMN accesorios JSONB NOT NULL DEFAULT '[]'::jsonb;
