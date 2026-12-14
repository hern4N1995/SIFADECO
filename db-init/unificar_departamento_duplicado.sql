-- Unificar un departamento duplicado (ej. "Concepcion" sin acento -> "Concepción").
-- Pasa todas las referencias del departamento duplicado al correcto y elimina el duplicado.
--
-- PASO 1: correr el DIAGNÓSTICO y anotar los ids.
-- PASO 2: completar v_correcto / v_duplicado en el bloque de UNIFICACIÓN y ejecutarlo.
-- Hacer un backup antes (pg_dump) y probar primero en la base local.

-- =====================================================================
-- DIAGNÓSTICO (solo lectura)
-- =====================================================================

-- 1) Departamentos que coinciden sin distinguir acentos ni mayúsculas.
--    OJO: hay "Concepción" en varias provincias (Corrientes, Misiones, Tucumán):
--    solo se unifican los que son de la MISMA provincia.
SELECT d.id_departamento,
       d.nombre_departamento,
       p.descripcion AS provincia,
       (SELECT COUNT(*) FROM tropa t     WHERE t.id_departamento = d.id_departamento) AS tropas,
       (SELECT COUNT(*) FROM planta pl   WHERE pl.id_departamento = d.id_departamento) AS plantas,
       (SELECT COUNT(*) FROM localidad l WHERE l.id_departamento = d.id_departamento) AS localidades
  FROM departamento d
  JOIN provincia p ON p.id_provincia = d.id_provincia
 WHERE translate(lower(d.nombre_departamento), 'áéíóúü', 'aeiouu') = 'concepcion'
 ORDER BY p.descripcion, d.id_departamento;

-- 2) Todas las tablas con clave foránea a departamento (por si hay otras además
--    de tropa, planta y localidad; si aparece otra, avisar antes de unificar).
SELECT tc.table_name, kcu.column_name
  FROM information_schema.table_constraints tc
  JOIN information_schema.key_column_usage kcu
    ON kcu.constraint_name = tc.constraint_name
  JOIN information_schema.constraint_column_usage ccu
    ON ccu.constraint_name = tc.constraint_name
 WHERE tc.constraint_type = 'FOREIGN KEY'
   AND ccu.table_name = 'departamento';

-- 3) Otros posibles duplicados por acentos/mayúsculas en la misma provincia.
SELECT p.descripcion AS provincia,
       translate(lower(trim(d.nombre_departamento)), 'áéíóúü', 'aeiouu') AS nombre_normalizado,
       string_agg(d.id_departamento || ': ' || d.nombre_departamento, ' | ' ORDER BY d.id_departamento) AS departamentos
  FROM departamento d
  JOIN provincia p ON p.id_provincia = d.id_provincia
 GROUP BY p.descripcion, translate(lower(trim(d.nombre_departamento)), 'áéíóúü', 'aeiouu')
HAVING COUNT(*) > 1
 ORDER BY 1, 2;


-- =====================================================================
-- UNIFICACIÓN (completar los dos ids y ejecutar el bloque completo)
-- Todo corre en una transacción: si algo falla, no se cambia nada.
-- =====================================================================
BEGIN;

DO $$
DECLARE
  v_correcto  INTEGER := 0;  -- id de "Concepción" (con acento)  <-- COMPLETAR
  v_duplicado INTEGER := 0;  -- id de "Concepcion" (sin acento)  <-- COMPLETAR
  v_prov_ok   INTEGER;
  v_prov_dup  INTEGER;
  v_n         INTEGER;
BEGIN
  IF v_correcto = 0 OR v_duplicado = 0 OR v_correcto = v_duplicado THEN
    RAISE EXCEPTION 'Completar v_correcto y v_duplicado con ids distintos';
  END IF;

  SELECT id_provincia INTO v_prov_ok  FROM departamento WHERE id_departamento = v_correcto;
  SELECT id_provincia INTO v_prov_dup FROM departamento WHERE id_departamento = v_duplicado;
  IF v_prov_ok IS NULL OR v_prov_dup IS NULL THEN
    RAISE EXCEPTION 'Alguno de los departamentos no existe';
  END IF;
  IF v_prov_ok <> v_prov_dup THEN
    RAISE EXCEPTION 'Los departamentos son de provincias distintas: no se unifican';
  END IF;

  -- a) Localidades con el mismo nombre en ambos departamentos: las tropas pasan a la
  --    localidad del departamento correcto y la localidad duplicada se elimina.
  UPDATE tropa t
     SET id_localidad = lok.id_localidad
    FROM localidad ldup
    JOIN localidad lok
      ON lok.id_departamento = v_correcto
     AND lower(lok.nombre) = lower(ldup.nombre)
   WHERE ldup.id_departamento = v_duplicado
     AND t.id_localidad = ldup.id_localidad;
  GET DIAGNOSTICS v_n = ROW_COUNT;
  RAISE NOTICE 'Tropas reasignadas a localidad existente: %', v_n;

  DELETE FROM localidad ldup
   USING localidad lok
   WHERE ldup.id_departamento = v_duplicado
     AND lok.id_departamento = v_correcto
     AND lower(lok.nombre) = lower(ldup.nombre);
  GET DIAGNOSTICS v_n = ROW_COUNT;
  RAISE NOTICE 'Localidades duplicadas eliminadas: %', v_n;

  -- b) El resto de las localidades se mueve al departamento correcto.
  UPDATE localidad SET id_departamento = v_correcto WHERE id_departamento = v_duplicado;
  GET DIAGNOSTICS v_n = ROW_COUNT;
  RAISE NOTICE 'Localidades movidas: %', v_n;

  -- c) Tropas y plantas.
  UPDATE tropa SET id_departamento = v_correcto WHERE id_departamento = v_duplicado;
  GET DIAGNOSTICS v_n = ROW_COUNT;
  RAISE NOTICE 'Tropas movidas: %', v_n;

  UPDATE planta SET id_departamento = v_correcto WHERE id_departamento = v_duplicado;
  GET DIAGNOSTICS v_n = ROW_COUNT;
  RAISE NOTICE 'Plantas movidas: %', v_n;

  -- d) Eliminar el duplicado. Si otra tabla todavía lo referencia, este DELETE falla
  --    y toda la transacción se revierte (ver consulta 2 del diagnóstico).
  DELETE FROM departamento WHERE id_departamento = v_duplicado;
  RAISE NOTICE 'Departamento % eliminado; todo quedó en %', v_duplicado, v_correcto;
END $$;

-- Revisar los NOTICE. Si todo está bien: COMMIT; si algo no cuadra: ROLLBACK;
-- COMMIT;
