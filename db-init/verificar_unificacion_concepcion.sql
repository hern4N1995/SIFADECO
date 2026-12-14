-- Verificación de la unificación "Concepcion" -> "Concepción" (provincia Corrientes).
-- Uso:
--   1) Correr la sección ANTES (guarda una foto en tablas chk_unif_*).
--   2) Correr unificar_departamento_duplicado.sql con los ids que muestra el ANTES.
--   3) Correr la sección DESPUÉS: cada control debe dar el resultado indicado.
--   4) Si todo está bien, correr la LIMPIEZA para borrar las tablas de control.

-- =====================================================================
-- ANTES
-- =====================================================================

-- A1) Identificar los dos departamentos de Corrientes. Debe devolver 2 filas:
--     uno con acento (el correcto) y uno sin acento (el duplicado).
SELECT d.id_departamento, d.nombre_departamento, p.descripcion AS provincia
  FROM departamento d
  JOIN provincia p ON p.id_provincia = d.id_provincia
 WHERE lower(p.descripcion) = 'corrientes'
   AND translate(lower(trim(d.nombre_departamento)), 'áéíóúü', 'aeiouu') = 'concepcion';

-- A2) Guardar los ids (falla si no hay exactamente uno de cada uno).
DROP TABLE IF EXISTS chk_unif_ids;
CREATE TABLE chk_unif_ids AS
SELECT
  (SELECT d.id_departamento FROM departamento d JOIN provincia p ON p.id_provincia = d.id_provincia
    WHERE lower(p.descripcion) = 'corrientes'
      AND translate(lower(trim(d.nombre_departamento)), 'áéíóúü', 'aeiouu') = 'concepcion'
      AND d.nombre_departamento LIKE '%ó%') AS id_correcto,
  (SELECT d.id_departamento FROM departamento d JOIN provincia p ON p.id_provincia = d.id_provincia
    WHERE lower(p.descripcion) = 'corrientes'
      AND translate(lower(trim(d.nombre_departamento)), 'áéíóúü', 'aeiouu') = 'concepcion'
      AND d.nombre_departamento NOT LIKE '%ó%') AS id_duplicado,
  (SELECT COUNT(*) FROM tropa)  AS total_tropas_sistema,
  (SELECT COUNT(*) FROM planta) AS total_plantas_sistema;

SELECT * FROM chk_unif_ids;  -- anotar id_correcto e id_duplicado para el script de unificación

-- A3) Foto de las tropas de ambos departamentos (con su localidad).
DROP TABLE IF EXISTS chk_unif_tropa;
CREATE TABLE chk_unif_tropa AS
SELECT t.id_tropa, t.n_tropa, t.dte_dtu, t.id_departamento, t.id_localidad,
       l.nombre AS localidad_nombre
  FROM tropa t
  LEFT JOIN localidad l ON l.id_localidad = t.id_localidad
 WHERE t.id_departamento IN (SELECT id_correcto FROM chk_unif_ids
                             UNION SELECT id_duplicado FROM chk_unif_ids);

-- A4) Foto de plantas y localidades.
DROP TABLE IF EXISTS chk_unif_planta;
CREATE TABLE chk_unif_planta AS
SELECT id_planta, nombre, id_departamento
  FROM planta
 WHERE id_departamento IN (SELECT id_correcto FROM chk_unif_ids
                           UNION SELECT id_duplicado FROM chk_unif_ids);

DROP TABLE IF EXISTS chk_unif_localidad;
CREATE TABLE chk_unif_localidad AS
SELECT id_localidad, nombre, id_departamento
  FROM localidad
 WHERE id_departamento IN (SELECT id_correcto FROM chk_unif_ids
                           UNION SELECT id_duplicado FROM chk_unif_ids);

-- A5) Resumen previo: cuántos registros hay en cada departamento.
SELECT 'correcto' AS depto,
       (SELECT COUNT(*) FROM chk_unif_tropa     WHERE id_departamento = i.id_correcto) AS tropas,
       (SELECT COUNT(*) FROM chk_unif_planta    WHERE id_departamento = i.id_correcto) AS plantas,
       (SELECT COUNT(*) FROM chk_unif_localidad WHERE id_departamento = i.id_correcto) AS localidades
  FROM chk_unif_ids i
UNION ALL
SELECT 'duplicado',
       (SELECT COUNT(*) FROM chk_unif_tropa     WHERE id_departamento = i.id_duplicado),
       (SELECT COUNT(*) FROM chk_unif_planta    WHERE id_departamento = i.id_duplicado),
       (SELECT COUNT(*) FROM chk_unif_localidad WHERE id_departamento = i.id_duplicado)
  FROM chk_unif_ids i;

-- A6) Detalle de lo que se va a mover (para revisar a ojo).
SELECT c.id_tropa, c.n_tropa, c.dte_dtu, c.localidad_nombre
  FROM chk_unif_tropa c, chk_unif_ids i
 WHERE c.id_departamento = i.id_duplicado
 ORDER BY c.n_tropa;


-- =====================================================================
-- DESPUÉS (cada consulta indica el resultado esperado)
-- =====================================================================

-- D1) El duplicado ya no existe.                         Esperado: 0
SELECT COUNT(*) AS duplicado_existe
  FROM departamento d, chk_unif_ids i
 WHERE d.id_departamento = i.id_duplicado;

-- D2) Nada sigue apuntando al duplicado.                  Esperado: 0 | 0 | 0
SELECT (SELECT COUNT(*) FROM tropa     t, chk_unif_ids i WHERE t.id_departamento = i.id_duplicado) AS tropas,
       (SELECT COUNT(*) FROM planta    p, chk_unif_ids i WHERE p.id_departamento = i.id_duplicado) AS plantas,
       (SELECT COUNT(*) FROM localidad l, chk_unif_ids i WHERE l.id_departamento = i.id_duplicado) AS localidades;

-- D3) No se perdió ni se creó ninguna tropa/planta.       Esperado: las dos columnas en 0
SELECT (SELECT COUNT(*) FROM tropa)  - i.total_tropas_sistema  AS dif_tropas,
       (SELECT COUNT(*) FROM planta) - i.total_plantas_sistema AS dif_plantas
  FROM chk_unif_ids i;

-- D4) Todas las tropas de la foto están ahora en el correcto.   Esperado: sin filas
SELECT c.id_tropa, c.n_tropa, t.id_departamento AS depto_actual
  FROM chk_unif_tropa c
  LEFT JOIN tropa t ON t.id_tropa = c.id_tropa
  CROSS JOIN chk_unif_ids i
 WHERE t.id_tropa IS NULL OR t.id_departamento <> i.id_correcto;

-- D5) Ninguna tropa perdió ni cambió su localidad (se compara por nombre, porque
--     las localidades repetidas se fusionan y cambian de id).   Esperado: sin filas
SELECT c.id_tropa, c.n_tropa,
       c.localidad_nombre AS localidad_antes,
       l.nombre           AS localidad_ahora,
       l.id_departamento  AS depto_localidad
  FROM chk_unif_tropa c
  JOIN tropa t ON t.id_tropa = c.id_tropa
  LEFT JOIN localidad l ON l.id_localidad = t.id_localidad
  CROSS JOIN chk_unif_ids i
 WHERE (c.localidad_nombre IS NULL) <> (l.nombre IS NULL)
    OR lower(c.localidad_nombre) <> lower(l.nombre)
    OR (l.id_localidad IS NOT NULL AND l.id_departamento <> i.id_correcto);

-- D6) Todas las plantas de la foto están ahora en el correcto.  Esperado: sin filas
SELECT c.id_planta, c.nombre, p.id_departamento AS depto_actual
  FROM chk_unif_planta c
  LEFT JOIN planta p ON p.id_planta = c.id_planta
  CROSS JOIN chk_unif_ids i
 WHERE p.id_planta IS NULL OR p.id_departamento <> i.id_correcto;

-- D7) Todas las localidades de la foto siguen existiendo en el correcto
--     (por nombre, porque las repetidas se fusionan).             Esperado: sin filas
SELECT c.id_localidad, c.nombre
  FROM chk_unif_localidad c
  CROSS JOIN chk_unif_ids i
 WHERE NOT EXISTS (
   SELECT 1 FROM localidad l
    WHERE l.id_departamento = i.id_correcto
      AND lower(l.nombre) = lower(c.nombre)
 );

-- D8) Resumen final: el correcto tiene la suma de ambos.
--     Esperado: tropas_ahora = tropas_foto y plantas_ahora = plantas_foto
SELECT (SELECT COUNT(*) FROM tropa  t WHERE t.id_departamento = i.id_correcto) AS tropas_ahora,
       (SELECT COUNT(*) FROM chk_unif_tropa)                                     AS tropas_foto,
       (SELECT COUNT(*) FROM planta p WHERE p.id_departamento = i.id_correcto) AS plantas_ahora,
       (SELECT COUNT(*) FROM chk_unif_planta)                                    AS plantas_foto
  FROM chk_unif_ids i;


-- =====================================================================
-- LIMPIEZA (solo cuando todo dio bien)
-- =====================================================================
-- DROP TABLE chk_unif_ids, chk_unif_tropa, chk_unif_planta, chk_unif_localidad;
