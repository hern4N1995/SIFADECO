const pool = require('../db');

const esEntero = (v) => /^\d+$/.test(String(v ?? ''));

const limpiarTexto = (v, max) => {
  if (v === undefined || v === null) return null;
  const s = String(v).trim().replace(/\s+/g, ' ');
  if (!s) return null;
  return s.slice(0, max);
};

const numeroONull = (v) => {
  if (v === undefined || v === null || v === '') return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
};

// Valida y normaliza los campos de una localidad. Devuelve { error } o { datos }.
const validarDatos = (body) => {
  const nombre = limpiarTexto(body.nombre, 100);
  if (!nombre) return { error: 'El nombre de la localidad es obligatorio' };
  if (!esEntero(body.id_departamento)) {
    return { error: 'Departamento inválido' };
  }
  const latitud = numeroONull(body.latitud);
  const longitud = numeroONull(body.longitud);
  if ((body.latitud && latitud === null) || (body.longitud && longitud === null)) {
    return { error: 'Latitud o longitud inválida' };
  }
  return {
    datos: {
      nombre,
      id_departamento: Number(body.id_departamento),
      municipio: limpiarTexto(body.municipio, 100),
      cp: limpiarTexto(body.cp, 10),
      latitud,
      longitud,
    },
  };
};

const existeDepartamento = async (id) => {
  const r = await pool.query(
    'SELECT 1 FROM departamento WHERE id_departamento = $1',
    [id],
  );
  return r.rowCount > 0;
};

// Listar localidades (con departamento y provincia).
// ?id_departamento=X filtra por departamento (lo usa el formulario de tropa).
const obtenerLocalidades = async (req, res) => {
  const { id_departamento } = req.query;

  if (id_departamento !== undefined && !esEntero(id_departamento)) {
    return res.status(400).json({ error: 'id_departamento inválido' });
  }

  try {
    const params = [];
    let where = '';
    if (id_departamento !== undefined) {
      params.push(Number(id_departamento));
      where = 'WHERE l.id_departamento = $1';
    }

    const resultado = await pool.query(
      `SELECT l.id_localidad AS id,
              l.nombre,
              l.municipio,
              l.cp,
              l.latitud,
              l.longitud,
              l.id_departamento,
              d.nombre_departamento AS departamento,
              p.id_provincia,
              p.descripcion AS provincia
         FROM localidad l
         JOIN departamento d ON d.id_departamento = l.id_departamento
         JOIN provincia p ON p.id_provincia = d.id_provincia
         ${where}
        ORDER BY p.descripcion, d.nombre_departamento, l.nombre`,
      params,
    );
    res.status(200).json(resultado.rows);
  } catch (error) {
    console.error('Error al obtener localidades:', error.message);
    res.status(500).json({ error: 'Error al obtener localidades' });
  }
};

// Crear localidad
const crearLocalidad = async (req, res) => {
  const { error, datos } = validarDatos(req.body);
  if (error) return res.status(400).json({ error });

  try {
    if (!(await existeDepartamento(datos.id_departamento))) {
      return res.status(400).json({ error: 'Departamento inexistente' });
    }

    const duplicada = await pool.query(
      `SELECT 1 FROM localidad
        WHERE id_departamento = $1 AND lower(nombre) = lower($2)
        LIMIT 1`,
      [datos.id_departamento, datos.nombre],
    );
    if (duplicada.rowCount > 0) {
      return res.status(409).json({
        error: 'Ya existe una localidad con ese nombre en el departamento',
      });
    }

    const nueva = await pool.query(
      `INSERT INTO localidad (id_departamento, nombre, municipio, cp, latitud, longitud)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING id_localidad AS id, nombre, id_departamento`,
      [
        datos.id_departamento,
        datos.nombre,
        datos.municipio,
        datos.cp,
        datos.latitud,
        datos.longitud,
      ],
    );
    res.status(201).json(nueva.rows[0]);
  } catch (error) {
    console.error('Error al crear localidad:', error.message);
    res.status(500).json({ error: 'Error al crear localidad' });
  }
};

// Editar localidad
const editarLocalidad = async (req, res) => {
  const { id } = req.params;
  if (!esEntero(id)) return res.status(400).json({ error: 'ID inválido' });

  const { error, datos } = validarDatos(req.body);
  if (error) return res.status(400).json({ error });

  try {
    const actual = await pool.query(
      'SELECT 1 FROM localidad WHERE id_localidad = $1',
      [id],
    );
    if (actual.rowCount === 0) {
      return res.status(404).json({ error: 'Localidad no encontrada' });
    }

    if (!(await existeDepartamento(datos.id_departamento))) {
      return res.status(400).json({ error: 'Departamento inexistente' });
    }

    const duplicada = await pool.query(
      `SELECT 1 FROM localidad
        WHERE id_departamento = $1 AND lower(nombre) = lower($2)
          AND id_localidad <> $3
        LIMIT 1`,
      [datos.id_departamento, datos.nombre, id],
    );
    if (duplicada.rowCount > 0) {
      return res.status(409).json({
        error: 'Ya existe una localidad con ese nombre en el departamento',
      });
    }

    await pool.query(
      `UPDATE localidad
          SET nombre = $1, id_departamento = $2, municipio = $3,
              cp = $4, latitud = $5, longitud = $6
        WHERE id_localidad = $7`,
      [
        datos.nombre,
        datos.id_departamento,
        datos.municipio,
        datos.cp,
        datos.latitud,
        datos.longitud,
        id,
      ],
    );
    res.status(200).json({ message: 'Localidad actualizada', id: Number(id) });
  } catch (error) {
    console.error('Error al editar localidad:', error.message);
    res.status(500).json({ error: 'Error al editar localidad' });
  }
};

// Eliminar localidad (falla si hay tropas que la usan)
const eliminarLocalidad = async (req, res) => {
  const { id } = req.params;
  if (!esEntero(id)) return res.status(400).json({ error: 'ID inválido' });

  try {
    const r = await pool.query(
      'DELETE FROM localidad WHERE id_localidad = $1',
      [id],
    );
    if (r.rowCount === 0) {
      return res.status(404).json({ error: 'Localidad no encontrada' });
    }
    res.status(200).json({ message: 'Localidad eliminada' });
  } catch (error) {
    if (error.code === '23503') {
      return res.status(409).json({
        error: 'No se puede eliminar: la localidad está asignada a una o más tropas',
      });
    }
    console.error('Error al eliminar localidad:', error.message);
    res.status(500).json({ error: 'Error al eliminar localidad' });
  }
};

module.exports = {
  obtenerLocalidades,
  crearLocalidad,
  editarLocalidad,
  eliminarLocalidad,
};
