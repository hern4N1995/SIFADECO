-- Migración 006: catálogo de localidades asociado a departamento.
--   a) Crea la tabla localidad (pertenece a un departamento).
--   b) Agrega tropa.id_localidad como columna OPCIONAL (nullable).
-- Ejecutar una sola vez sobre la base sifadecodb (después de la 005).
-- Luego cargar los datos con: node backend/scripts/import-localidades.js <ruta-al-csv>

-- a) Catálogo de localidades
CREATE TABLE IF NOT EXISTS localidad (
  id_localidad    SERIAL PRIMARY KEY,
  id_departamento INTEGER NOT NULL REFERENCES departamento(id_departamento),
  nombre          VARCHAR(100) NOT NULL,
  municipio       VARCHAR(100),          -- texto por ahora; puede pasar a tabla propia
  cp              VARCHAR(10),
  latitud         NUMERIC(10,7),
  longitud        NUMERIC(10,7),
  origen_id       INTEGER UNIQUE         -- id del CSV original; evita duplicar al reimportar
);

-- Una localidad no se repite dentro del mismo departamento (sin distinguir mayúsculas)
CREATE UNIQUE INDEX IF NOT EXISTS uq_localidad_depto_nombre
  ON localidad (id_departamento, lower(nombre));

-- b) Localidad opcional en la tropa
ALTER TABLE tropa ADD COLUMN IF NOT EXISTS id_localidad INTEGER REFERENCES localidad(id_localidad);
CREATE INDEX IF NOT EXISTS idx_tropa_id_localidad ON tropa(id_localidad);
