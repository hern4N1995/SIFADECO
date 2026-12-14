-- Corrección de departamentos mal cargados (Corrientes y Chaco).
--   * Duplicados: se pasan tropas, plantas y localidades al departamento correcto
--     y se elimina el duplicado.
--   * "PRIMERO DE MAYO" (Chaco) se renombra a "1 de Mayo".
--   * "Laguna Brava" (Corrientes) es una localidad: sus tropas pasan al departamento
--     Capital con la localidad "Laguna Brava" y se elimina el departamento.
--
-- ORDEN: 1) MAPEO  2) FOTO  3) CORRECCIÓN (+ COMMIT)  4) VERIFICACIÓN  5) LIMPIEZA
-- Cada sección se corre completa, de arriba hacia abajo.
-- Hacer backup antes (pg_dump) y probar primero en la base local.

-- =====================================================================
-- 1) MAPEO: duplicado -> correcto
-- =====================================================================
DROP TABLE IF EXISTS chk_dep_map;
CREATE TABLE chk_dep_map (
  id_duplicado    INTEGER PRIMARY KEY,
  id_provincia    INTEGER NOT NULL,
  nombre_correcto TEXT    NOT NULL,
  nombre_dup      TEXT,
  id_correcto     INTEGER
);

INSERT INTO chk_dep_map (id_duplicado, id_provincia, nombre_correcto) VALUES
  (537, 2, 'Concepción'),               -- Corrientes
  (529, 2, 'San Martín'),               -- Corrientes
  (527, 2, 'Capital'),                  -- Corrientes: Laguna Brava es localidad de Capital
  (535, 4, 'Presidencia de la Plaza'),  -- Chaco
  (534, 4, '9 de Julio'),               -- Chaco
  (533, 4, 'Mayor Luis Jorge Fontana'), -- Chaco
  (531, 4, '12 de Octubre');            -- Chaco

-- Nombre actual del duplicado (queda NULL si el id no es de esa provincia)
UPDATE chk_dep_map m
   SET nombre_dup = d.nombre_departamento
  FROM departamento d
 WHERE d.id_departamento = m.id_duplicado
   AND d.id_provincia = m.id_provincia;

-- Id del correcto, buscado por nombre sin acentos ni mayúsculas en la misma provincia.
-- Si hay más de uno, esta consulta falla ("more than one row"): revisar antes de seguir.
UPDATE chk_dep_map m
   SET id_correcto = (
     SELECT d.id_departamento
       FROM departamento d
      WHERE d.id_provincia = m.id_provincia
        AND d.id_departamento <> m.id_duplicado
        AND translate(lower(trim(d.nombre_departamento)), 'áéíóúü', 'aeiouu')
          = translate(lower(trim(m.nombre_correcto)),    'áéíóúü', 'aeiouu')
   );

-- REVISAR: ninguna celda vacía en nombre_dup ni en id_correcto.
SELECT m.id_duplicado, m.nombre_dup, m.id_correcto, d.nombre_departamento AS nombre_correcto_en_bd,
       p.descripcion AS provincia
  FROM chk_dep_map m
  LEFT JOIN departamento d ON d.id_departamento = m.id_correcto
  LEFT JOIN provincia p    ON p.id_provincia = m.id_provincia
 ORDER BY m.id_provincia, m.id_duplicado;

-- REVISAR: tablas con columna id_departamento. Esperado: solo localidad, planta y tropa
-- (más "departamento" y las tablas chk_dep_* de este script). Si aparece otra, avisar:
-- la corrección se cancela sola si esa tabla usa alguno de los duplicados.
SELECT table_name
  FROM information_schema.columns
 WHERE table_schema = 'public' AND column_name = 'id_departamento'
 ORDER BY table_name;

-- REVISAR: el 532 es "PRIMERO DE MAYO" de Chaco y no existe ya un "1 de Mayo" en Chaco.
SELECT id_departamento, nombre_departamento, id_provincia
  FROM departamento
 WHERE id_departamento = 532
    OR (id_provincia = 4 AND translate(lower(trim(nombre_departamento)), 'áéíóúü', 'aeiouu') = '1 de mayo');


-- =====================================================================
-- 2) FOTO (estado antes del cambio)
-- =====================================================================
DROP TABLE IF EXISTS chk_dep_totales;
CREATE TABLE chk_dep_totales AS
SELECT (SELECT COUNT(*) FROM tropa)  AS tropas,
       (SELECT COUNT(*) FROM planta) AS plantas;

-- Departamentos involucrados: duplicados, correctos y el 532
DROP TABLE IF EXISTS chk_dep_ids;
CREATE TABLE chk_dep_ids AS
SELECT id_duplicado AS id FROM chk_dep_map
UNION SELECT id_correcto FROM chk_dep_map
UNION SELECT 532;

DROP TABLE IF EXISTS chk_dep_tropa;
CREATE TABLE chk_dep_tropa AS
SELECT t.id_tropa, t.n_tropa, t.dte_dtu,
       t.id_departamento AS depto_antes,
       l.nombre          AS localidad_antes
  FROM tropa t
  LEFT JOIN localidad l ON l.id_localidad = t.id_localidad
 WHERE t.id_departamento IN (SELECT id FROM chk_dep_ids);

DROP TABLE IF EXISTS chk_dep_planta;
CREATE TABLE chk_dep_planta AS
SELECT id_planta, nombre, id_departamento AS depto_antes
  FROM planta
 WHERE id_departamento IN (SELECT id FROM chk_dep_ids);

DROP TABLE IF EXISTS chk_dep_localidad;
CREATE TABLE chk_dep_localidad AS
SELECT id_localidad, nombre, id_departamento AS depto_antes
  FROM localidad
 WHERE id_departamento IN (SELECT id FROM chk_dep_ids);

-- Resumen de lo que se va a mover desde cada duplicado
SELECT m.id_duplicado, m.nombre_dup, '->' AS a, m.id_correcto, d.nombre_departamento AS correcto,
       (SELECT COUNT(*) FROM chk_dep_tropa     c WHERE c.depto_antes = m.id_duplicado) AS tropas,
       (SELECT COUNT(*) FROM chk_dep_planta    c WHERE c.depto_antes = m.id_duplicado) AS plantas,
       (SELECT COUNT(*) FROM chk_dep_localidad c WHERE c.depto_antes = m.id_duplicado) AS localidades
  FROM chk_dep_map m
  JOIN departamento d ON d.id_departamento = m.id_correcto
 ORDER BY m.id_provincia, m.id_duplicado;


-- =====================================================================
-- 3) CORRECCIÓN (todo en una transacción)
-- =====================================================================
BEGIN;

DO $$
DECLARE
  r        RECORD;
  v_n      INTEGER;
  v_capital INTEGER;
  v_lb     INTEGER;
  v_tabla  TEXT;
BEGIN
  IF EXISTS (SELECT 1 FROM chk_dep_map WHERE nombre_dup IS NULL OR id_correcto IS NULL) THEN
    RAISE EXCEPTION 'chk_dep_map incompleto: revisar la sección 1 (MAPEO)';
  END IF;

  -- Otras tablas con id_departamento (con o sin FK) que usen un duplicado:
  -- si existen, se cancela para no dejar referencias huérfanas.
  FOR v_tabla IN
    SELECT table_name FROM information_schema.columns
     WHERE table_schema = 'public' AND column_name = 'id_departamento'
       AND table_name NOT IN ('departamento', 'localidad', 'planta', 'tropa')
       AND table_name NOT LIKE 'chk_dep_%'
  LOOP
    EXECUTE format(
      'SELECT COUNT(*) FROM %I WHERE id_departamento IN (SELECT id_duplicado FROM chk_dep_map)',
      v_tabla) INTO v_n;
    IF v_n > 0 THEN
      RAISE EXCEPTION 'La tabla % tiene % fila(s) con un departamento duplicado: hay que incluirla en el script', v_tabla, v_n;
    END IF;
  END LOOP;
  IF EXISTS (SELECT 1 FROM departamento
              WHERE id_provincia = 4 AND id_departamento <> 532
                AND translate(lower(trim(nombre_departamento)), 'áéíóúü', 'aeiouu') = '1 de mayo') THEN
    RAISE EXCEPTION 'Ya existe "1 de Mayo" en Chaco: el 532 debería unificarse, no renombrarse';
  END IF;

  FOR r IN SELECT * FROM chk_dep_map ORDER BY id_duplicado LOOP
    -- a) Localidades con el mismo nombre en ambos: las tropas pasan a la del correcto
    UPDATE tropa t
       SET id_localidad = lok.id_localidad
      FROM localidad ldup
      JOIN localidad lok
        ON lok.id_departamento = r.id_correcto
       AND lower(lok.nombre) = lower(ldup.nombre)
     WHERE ldup.id_departamento = r.id_duplicado
       AND t.id_localidad = ldup.id_localidad;

    DELETE FROM localidad ldup
     USING localidad lok
     WHERE ldup.id_departamento = r.id_duplicado
       AND lok.id_departamento = r.id_correcto
       AND lower(lok.nombre) = lower(ldup.nombre);

    -- b) Resto de localidades, tropas y plantas
    UPDATE localidad SET id_departamento = r.id_correcto WHERE id_departamento = r.id_duplicado;
    UPDATE tropa     SET id_departamento = r.id_correcto WHERE id_departamento = r.id_duplicado;
    GET DIAGNOSTICS v_n = ROW_COUNT;
    UPDATE planta    SET id_departamento = r.id_correcto WHERE id_departamento = r.id_duplicado;

    -- c) Eliminar el duplicado (falla si otra tabla todavía lo usa -> se revierte todo)
    DELETE FROM departamento WHERE id_departamento = r.id_duplicado;
    RAISE NOTICE '% (%) -> % : % tropas movidas', r.nombre_dup, r.id_duplicado, r.id_correcto, v_n;
  END LOOP;

  -- Laguna Brava: las tropas que estaban en ese "departamento" y no tenían localidad
  -- quedan con la localidad "Laguna Brava" de Capital (se crea si no existe).
  SELECT id_correcto INTO v_capital FROM chk_dep_map WHERE id_duplicado = 527;

  SELECT id_localidad INTO v_lb
    FROM localidad
   WHERE id_departamento = v_capital
     AND translate(lower(trim(nombre)), 'áéíóúü', 'aeiouu') = 'laguna brava';

  IF v_lb IS NULL THEN
    INSERT INTO localidad (id_departamento, nombre)
    VALUES (v_capital, 'Laguna Brava')
    RETURNING id_localidad INTO v_lb;
    RAISE NOTICE 'Localidad Laguna Brava creada en Capital (id %)', v_lb;
  END IF;

  UPDATE tropa
     SET id_localidad = v_lb
   WHERE id_tropa IN (SELECT id_tropa FROM chk_dep_tropa WHERE depto_antes = 527)
     AND id_localidad IS NULL;
  GET DIAGNOSTICS v_n = ROW_COUNT;
  RAISE NOTICE 'Tropas de Laguna Brava con localidad asignada: %', v_n;

  -- Renombrar PRIMERO DE MAYO
  UPDATE departamento
     SET nombre_departamento = '1 de Mayo'
   WHERE id_departamento = 532 AND id_provincia = 4;
  GET DIAGNOSTICS v_n = ROW_COUNT;
  IF v_n <> 1 THEN
    RAISE EXCEPTION 'No se encontró el departamento 532 de Chaco para renombrar';
  END IF;
  RAISE NOTICE 'PRIMERO DE MAYO renombrado a 1 de Mayo';
END $$;

-- Revisar los NOTICE (y si querés, correr la VERIFICACIÓN acá mismo, antes de confirmar).
-- Si todo está bien:   COMMIT;
-- Si algo no cuadra:   ROLLBACK;


-- =====================================================================
-- 4) VERIFICACIÓN (cada consulta indica el resultado esperado)
-- =====================================================================

-- V1) Los duplicados ya no existen.                                 Esperado: 0
SELECT COUNT(*) AS duplicados_que_quedan
  FROM departamento WHERE id_departamento IN (SELECT id_duplicado FROM chk_dep_map);

-- V2) Nada apunta a los duplicados.                                  Esperado: 0 | 0 | 0
SELECT (SELECT COUNT(*) FROM tropa     WHERE id_departamento IN (SELECT id_duplicado FROM chk_dep_map)) AS tropas,
       (SELECT COUNT(*) FROM planta    WHERE id_departamento IN (SELECT id_duplicado FROM chk_dep_map)) AS plantas,
       (SELECT COUNT(*) FROM localidad WHERE id_departamento IN (SELECT id_duplicado FROM chk_dep_map)) AS localidades;

-- V3) No se perdió ni se creó ninguna tropa/planta.                  Esperado: 0 | 0
SELECT (SELECT COUNT(*) FROM tropa)  - t.tropas  AS dif_tropas,
       (SELECT COUNT(*) FROM planta) - t.plantas AS dif_plantas
  FROM chk_dep_totales t;

-- V4) Cada tropa quedó en el departamento esperado.                  Esperado: sin filas
SELECT c.id_tropa, c.n_tropa, c.depto_antes,
       COALESCE(m.id_correcto, c.depto_antes) AS depto_esperado,
       t.id_departamento                       AS depto_actual
  FROM chk_dep_tropa c
  LEFT JOIN chk_dep_map m ON m.id_duplicado = c.depto_antes
  LEFT JOIN tropa t       ON t.id_tropa = c.id_tropa
 WHERE t.id_tropa IS NULL
    OR t.id_departamento <> COALESCE(m.id_correcto, c.depto_antes);

-- V5) Cada tropa tiene la localidad esperada (la misma de antes; las de Laguna
--     Brava sin localidad ahora tienen "Laguna Brava"), y la localidad es de su
--     departamento.                                                    Esperado: sin filas
SELECT c.id_tropa, c.n_tropa,
       CASE WHEN c.depto_antes = 527 THEN COALESCE(c.localidad_antes, 'Laguna Brava')
            ELSE c.localidad_antes END AS localidad_esperada,
       l.nombre AS localidad_actual
  FROM chk_dep_tropa c
  JOIN tropa t ON t.id_tropa = c.id_tropa
  LEFT JOIN localidad l ON l.id_localidad = t.id_localidad
 WHERE lower(COALESCE(CASE WHEN c.depto_antes = 527 THEN COALESCE(c.localidad_antes, 'Laguna Brava')
                           ELSE c.localidad_antes END, '#'))
       <> lower(COALESCE(l.nombre, '#'))
    OR (l.id_localidad IS NOT NULL AND l.id_departamento <> t.id_departamento);

-- V6) Cada planta quedó en el departamento esperado.                 Esperado: sin filas
SELECT c.id_planta, c.nombre, t.id_departamento AS depto_actual
  FROM chk_dep_planta c
  LEFT JOIN chk_dep_map m ON m.id_duplicado = c.depto_antes
  LEFT JOIN planta t      ON t.id_planta = c.id_planta
 WHERE t.id_planta IS NULL
    OR t.id_departamento <> COALESCE(m.id_correcto, c.depto_antes);

-- V7) Todas las localidades siguen existiendo (por nombre) en el
--     departamento esperado.                                          Esperado: sin filas
SELECT c.id_localidad, c.nombre, COALESCE(m.id_correcto, c.depto_antes) AS depto_esperado
  FROM chk_dep_localidad c
  LEFT JOIN chk_dep_map m ON m.id_duplicado = c.depto_antes
 WHERE NOT EXISTS (
   SELECT 1 FROM localidad l
    WHERE l.id_departamento = COALESCE(m.id_correcto, c.depto_antes)
      AND lower(l.nombre) = lower(c.nombre)
 );

-- V8) Renombre.                                                      Esperado: 1 de Mayo
SELECT nombre_departamento FROM departamento WHERE id_departamento = 532;

-- V9) Resumen: tropas en cada departamento correcto (antes la suma de ambos, ahora uno solo).
--     Esperado: tropas_ahora = tropas_esperadas en todas las filas
SELECT d.id_departamento, d.nombre_departamento,
       (SELECT COUNT(*) FROM tropa t WHERE t.id_departamento = d.id_departamento) AS tropas_ahora,
       (SELECT COUNT(*) FROM chk_dep_tropa c
          LEFT JOIN chk_dep_map m ON m.id_duplicado = c.depto_antes
         WHERE COALESCE(m.id_correcto, c.depto_antes) = d.id_departamento)        AS tropas_esperadas
  FROM departamento d
 WHERE d.id_departamento IN (SELECT id_correcto FROM chk_dep_map UNION SELECT 532)
 ORDER BY d.id_provincia, d.nombre_departamento;


-- =====================================================================
-- 5) LIMPIEZA (solo cuando todo dio bien y se hizo COMMIT)
-- =====================================================================
-- DROP TABLE chk_dep_map, chk_dep_ids, chk_dep_totales, chk_dep_tropa, chk_dep_planta, chk_dep_localidad;
