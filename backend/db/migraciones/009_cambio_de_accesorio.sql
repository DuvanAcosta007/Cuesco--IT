-- Acta de "Cambio de accesorio": reemplaza un accesorio de un acta ya firmada (teclado dañado, mouse que no le gustó…) sin tocar el acta original.
-- acta_origen_id: el acta original (de entrega o préstamo) a la que complementa. cambio: accesorio retirado y nuevo, motivo, destino y detalle.
ALTER TABLE actas ADD COLUMN acta_origen_id INTEGER REFERENCES actas (id) ON DELETE SET NULL;
ALTER TABLE actas ADD COLUMN cambio JSONB;
CREATE INDEX actas_origen_idx ON actas (acta_origen_id);

ALTER TABLE actas DROP CONSTRAINT IF EXISTS actas_tipo_check;
ALTER TABLE actas ADD CONSTRAINT actas_tipo_check CHECK (tipo IN ('Entrega', 'Devolución', 'Préstamo temporal', 'Cambio de accesorio'));
