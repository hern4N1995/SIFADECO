// src/controllers/tropaDetalle.controller.js
const db = require('../db'); // cliente pg

const ok = (res, data, msg = 'OK') =>
  res.status(200).json({ data, message: msg });
const err = (res, status = 500, error = 'Error interno') =>
  res.status(status).json({ error });

/**
 * Actualiza campos de un detalle de tropa.
 * Acepta id_cat_especie y/o cantidad en el body.
 */
async function updateDetalle(req, res) {
  try {
    const detalleIdRaw = req.params.detalleId;
    const detalleId = Number(detalleIdRaw);

    if (!Number.isInteger(detalleId) || detalleId <= 0) {
      return err(res, 400, 'detalleId inválido');
    }

    // permitimos recibir string o number; normalizamos a entero cuando corresponde
    let { id_cat_especie, cantidad } = req.body;

    const updates = {};
    if (
      id_cat_especie !== undefined &&
      id_cat_especie !== null &&
      id_cat_especie !== ''
    ) {
      const n = Number(id_cat_especie);
      updates.id_cat_especie = Number.isInteger(n) ? n : id_cat_especie;
    }
    if (cantidad !== undefined && cantidad !== null && cantidad !== '') {
      const nc = Number(cantidad);
      updates.cantidad = Number.isFinite(nc) ? nc : cantidad;
    }

    if (Object.keys(updates).length === 0)
      return err(res, 400, 'No hay campos para actualizar');

    const keys = Object.keys(updates);
    const sets = keys.map((k, i) => `${k} = $${i + 1}`).join(', ');
    const params = keys.map((k) => updates[k]);
    params.push(detalleId);

    const sql = `UPDATE tropa_detalle SET ${sets} WHERE id_tropa_detalle = $${keys.length + 1} RETURNING *;`;

    console.log('[tropaDetalle] SQL:', sql, 'PARAMS:', params);

    const result = await db.query(sql, params);
    const row = result.rows && result.rows[0];
    if (!row) return err(res, 404, 'Detalle no encontrado');

    // Traer fila enriquecida con datos de categoría y especie para el frontend
    const joinSql = `
      SELECT
        td.id_tropa_detalle AS id,
        td.id_tropa,
        td.id_especie,
        e.descripcion AS especie_nombre,
        td.id_cat_especie,
        ce.descripcion AS categoria_nombre,
        td.cantidad
      FROM tropa_detalle td
      LEFT JOIN categoria_especie ce ON td.id_cat_especie = ce.id_cat_especie
      LEFT JOIN especie e ON td.id_especie = e.id_especie
      WHERE td.id_tropa_detalle = $1
      LIMIT 1;
    `;
    const joined = await db.query(joinSql, [detalleId]);
    const joinedRow = joined.rows && joined.rows[0];

    return ok(res, joinedRow, 'Detalle actualizado');
  } catch (e) {
    console.error('updateDetalle error', e && (e.stack || e));
    return err(res, 500, 'Error actualizando detalle');
  }
}

async function patchDetalle(req, res) {
  return updateDetalle(req, res);
}

/**
 * Edita el grupo (tropa + especie + categoría) que muestra Detalle Tropa.
 * Body: { remanente, id_especie_nuevo?, id_cat_especie_nuevo? }
 * - Sin especie/categoría nueva: ajusta la cantidad pendiente de faena (remanente).
 * - Con especie/categoría nueva: mueve los animales pendientes de faena al grupo
 *   destino; los ya faenados quedan en la categoría original para no alterar
 *   faenas ni decomisos registrados.
 */
async function updateCategoriaDetalle(req, res) {
  const tropaId = Number(req.params.tropaId);
  const especieId = Number(req.params.especieId);
  const categoriaId = Number(req.params.categoriaId);
  const remanenteRaw = req.body?.remanente;
  const remanenteObjetivo = Number(remanenteRaw);
  const especieNueva = Number(req.body?.id_especie_nuevo ?? especieId);
  const categoriaNueva = Number(req.body?.id_cat_especie_nuevo ?? categoriaId);

  if (
    !Number.isInteger(tropaId) ||
    tropaId <= 0 ||
    !Number.isInteger(especieId) ||
    especieId <= 0 ||
    !Number.isInteger(categoriaId) ||
    categoriaId <= 0
  ) {
    return err(res, 400, 'Identificadores de tropa o categoría inválidos');
  }

  if (
    remanenteRaw === undefined ||
    remanenteRaw === null ||
    remanenteRaw === '' ||
    !Number.isSafeInteger(remanenteObjetivo) ||
    remanenteObjetivo < 0
  ) {
    return err(res, 400, 'El remanente debe ser un número entero no negativo');
  }

  if (
    !Number.isInteger(especieNueva) ||
    especieNueva <= 0 ||
    !Number.isInteger(categoriaNueva) ||
    categoriaNueva <= 0
  ) {
    return err(res, 400, 'Especie o categoría nueva inválida');
  }

  const cambiaGrupo = especieNueva !== especieId || categoriaNueva !== categoriaId;

  const client = await db.connect();
  let transactionOpen = false;

  try {
    await client.query('BEGIN');
    transactionOpen = true;

    const result = await client.query(
      `SELECT
         td.id_tropa_detalle,
         td.cantidad,
         COALESCE((
           SELECT SUM(fd.cantidad_faena)
           FROM faena_detalle fd
           WHERE fd.id_tropa_detalle = td.id_tropa_detalle
         ), 0)::int AS cantidad_faenada
       FROM tropa_detalle td
       WHERE td.id_tropa = $1
         AND td.id_especie = $2
         AND td.id_cat_especie = $3
       ORDER BY td.id_tropa_detalle
       FOR UPDATE OF td`,
      [tropaId, especieId, categoriaId],
    );

    if (result.rows.length === 0) {
      await client.query('ROLLBACK');
      transactionOpen = false;
      return err(res, 404, 'No se encontraron animales para esa categoría');
    }

    const rows = result.rows.map((row) => ({
      id: row.id_tropa_detalle,
      cantidad: Number(row.cantidad),
      faenada: Number(row.cantidad_faenada),
    }));
    if (rows.some((row) => row.cantidad < row.faenada)) {
      await client.query('ROLLBACK');
      transactionOpen = false;
      return err(
        res,
        409,
        'Los datos de la categoría son inconsistentes: hay más animales faenados que cargados',
      );
    }

    if (cambiaGrupo) {
      return await moverAGrupo(client, res, {
        tropaId,
        rows,
        especieNueva,
        categoriaNueva,
        cantidad: remanenteObjetivo,
      });
    }

    const faenadaTotal = rows.reduce((total, row) => total + row.faenada, 0);
    const reduccionObjetivo =
      rows.reduce((total, row) => total + row.cantidad, 0) -
      (remanenteObjetivo + faenadaTotal);

    if (reduccionObjetivo > 0) {
      let pendiente = reduccionObjetivo;

      for (const row of rows) {
        const disponible = row.cantidad - row.faenada;
        const reducir = Math.min(disponible, pendiente);

        if (reducir > 0) {
          row.cantidad -= reducir;
          pendiente -= reducir;
        }
      }

      if (pendiente > 0) {
        await client.query('ROLLBACK');
        transactionOpen = false;
        return err(
          res,
          409,
          'No se pudo reducir la cantidad sin modificar animales ya faenados',
        );
      }
    } else if (reduccionObjetivo < 0) {
      rows[0].cantidad -= reduccionObjetivo;
    }

    for (const row of rows) {
      await client.query(
        'UPDATE tropa_detalle SET cantidad = $1 WHERE id_tropa_detalle = $2',
        [row.cantidad, row.id],
      );
    }

    await client.query('COMMIT');
    transactionOpen = false;

    return ok(
      res,
      {
        id_tropa: tropaId,
        id_especie: especieId,
        id_cat_especie: categoriaId,
        remanente: remanenteObjetivo,
      },
      'Cantidad actualizada',
    );
  } catch (e) {
    // moverAGrupo cierra su propia transacción; un ROLLBACK de más solo genera un aviso
    if (transactionOpen) await client.query('ROLLBACK').catch(() => {});
    console.error('updateCategoriaDetalle error', e && (e.stack || e));
    return err(res, 500, 'Error actualizando cantidad de la categoría');
  } finally {
    client.release();
  }
}

/**
 * Mueve los animales pendientes de faena de un grupo a otra especie/categoría.
 * Se ejecuta dentro de la transacción abierta por updateCategoriaDetalle
 * (las filas de origen ya están bloqueadas) y la cierra con COMMIT o ROLLBACK.
 */
async function moverAGrupo(client, res, { tropaId, rows, especieNueva, categoriaNueva, cantidad }) {
  const rollback = async (status, mensaje) => {
    await client.query('ROLLBACK');
    return err(res, status, mensaje);
  };

  if (cantidad <= 0) {
    return rollback(400, 'Indique la cantidad de animales para la nueva categoría');
  }

  const cat = await client.query(
    'SELECT id_especie FROM categoria_especie WHERE id_cat_especie = $1',
    [categoriaNueva],
  );
  if (cat.rows.length === 0) {
    return rollback(400, 'La categoría seleccionada no existe');
  }
  if (Number(cat.rows[0].id_especie) !== especieNueva) {
    return rollback(400, 'La categoría seleccionada no pertenece a la especie elegida');
  }

  const pendientes = rows.reduce((total, row) => total + (row.cantidad - row.faenada), 0);
  if (pendientes <= 0) {
    return rollback(
      409,
      'Todos los animales de esta categoría ya fueron faenados; no se puede cambiar su categoría',
    );
  }

  // Origen: quedan solo los animales ya faenados. Las filas sin faenas se eliminan.
  for (const row of rows) {
    if (row.faenada > 0) {
      await client.query(
        'UPDATE tropa_detalle SET cantidad = $1 WHERE id_tropa_detalle = $2',
        [row.faenada, row.id],
      );
    } else {
      const borrado = await client.query(
        `DELETE FROM tropa_detalle
          WHERE id_tropa_detalle = $1
            AND NOT EXISTS (SELECT 1 FROM faena_detalle WHERE id_tropa_detalle = $1)`,
        [row.id],
      );
      if (borrado.rowCount === 0) {
        // Referenciada por una faena con 0 animales: se deja en 0 en lugar de borrarla
        await client.query(
          'UPDATE tropa_detalle SET cantidad = 0 WHERE id_tropa_detalle = $1',
          [row.id],
        );
      }
    }
  }

  // Destino: si la tropa ya tiene esa especie/categoría se suma; si no, se crea.
  const destino = await client.query(
    `SELECT id_tropa_detalle, cantidad
       FROM tropa_detalle
      WHERE id_tropa = $1 AND id_especie = $2 AND id_cat_especie = $3
      ORDER BY id_tropa_detalle
      LIMIT 1
      FOR UPDATE`,
    [tropaId, especieNueva, categoriaNueva],
  );
  if (destino.rows.length > 0) {
    await client.query(
      'UPDATE tropa_detalle SET cantidad = cantidad + $1 WHERE id_tropa_detalle = $2',
      [cantidad, destino.rows[0].id_tropa_detalle],
    );
  } else {
    await client.query(
      `INSERT INTO tropa_detalle (id_tropa, id_especie, id_cat_especie, cantidad)
       VALUES ($1, $2, $3, $4)`,
      [tropaId, especieNueva, categoriaNueva, cantidad],
    );
  }

  // Una tropa tiene una sola especie: si quedan animales de otra especie
  // (otras categorías, o faenados que no se pueden mover) se cancela el cambio.
  const otraEspecie = await client.query(
    `SELECT 1 FROM tropa_detalle
      WHERE id_tropa = $1 AND id_especie <> $2 AND cantidad > 0
      LIMIT 1`,
    [tropaId, especieNueva],
  );
  if (otraEspecie.rows.length > 0) {
    return rollback(
      409,
      'No se puede cambiar la especie: la tropa tiene otras categorías o animales ya faenados de la especie actual',
    );
  }

  await client.query('COMMIT');

  const faenados = rows.reduce((total, row) => total + row.faenada, 0);
  return ok(
    res,
    {
      id_tropa: tropaId,
      id_especie: especieNueva,
      id_cat_especie: categoriaNueva,
      cantidad_movida: cantidad,
      faenados_en_origen: faenados,
    },
    faenados > 0
      ? `Categoría actualizada. ${faenados} animal(es) ya faenado(s) quedan en la categoría original.`
      : 'Categoría actualizada',
  );
}

/**
 * Elimina un detalle de tropa (DELETE físico).
 * Si prefieres soft-delete, cambia la consulta a UPDATE estado = false.
 */
async function deleteDetalle(req, res) {
  try {
    const detalleIdRaw = req.params.detalleId;
    const detalleId = Number(detalleIdRaw);

    if (!Number.isInteger(detalleId) || detalleId <= 0) {
      return err(res, 400, 'detalleId inválido');
    }

    const sql =
      'DELETE FROM tropa_detalle WHERE id_tropa_detalle = $1 RETURNING *;';
    const r = await db.query(sql, [detalleId]);
    const row = r.rows && r.rows[0];
    if (!row) return err(res, 404, 'Detalle no encontrado');

    return ok(res, row, 'Detalle eliminado');
  } catch (e) {
    console.error('deleteDetalle error', e && (e.stack || e));
    return err(res, 500, 'Error eliminando detalle');
  }
}

module.exports = {
  updateDetalle,
  patchDetalle,
  updateCategoriaDetalle,
  deleteDetalle,
};
