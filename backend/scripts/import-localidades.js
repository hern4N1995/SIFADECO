// scripts/import-localidades.js
// Carga el catálogo de localidades desde un CSV (columnas:
//   id,nombre,partido,municipio,cp,latitud,longitud).
// "partido" se asocia a departamento.nombre_departamento (provincia Corrientes).
//
// Uso (desde la carpeta backend):
//   node scripts/import-localidades.js "ruta/al/corrientes.csv" [--dry-run]
//
// Es idempotente: se puede correr varias veces sin duplicar localidades.
// Requiere haber ejecutado antes db-init/migration_006_localidad.sql.

const fs = require('fs');
const pool = require('../src/db');

const PROVINCIA = 'CORRIENTES';

const normalizar = (s) =>
  String(s || '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .toUpperCase();

// Parser CSV simple con soporte de campos entre comillas
const parseLinea = (linea) => {
  const campos = [];
  let actual = '';
  let entreComillas = false;
  for (let i = 0; i < linea.length; i++) {
    const c = linea[i];
    if (c === '"') {
      if (entreComillas && linea[i + 1] === '"') {
        actual += '"';
        i++;
      } else {
        entreComillas = !entreComillas;
      }
    } else if (c === ',' && !entreComillas) {
      campos.push(actual);
      actual = '';
    } else {
      actual += c;
    }
  }
  campos.push(actual);
  return campos.map((c) => c.trim());
};

const numeroONull = (v) => {
  if (v === undefined || v === '') return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
};

const main = async () => {
  const archivo = process.argv[2];
  const dryRun = process.argv.includes('--dry-run');

  if (!archivo) {
    console.error('Uso: node scripts/import-localidades.js <archivo.csv> [--dry-run]');
    process.exit(1);
  }

  const lineas = fs
    .readFileSync(archivo, 'utf8')
    .replace(/^﻿/, '')
    .split(/\r?\n/)
    .filter((l) => l.trim() !== '');

  const encabezado = parseLinea(lineas[0]).map((h) => h.toLowerCase());
  const idx = (nombre) => encabezado.indexOf(nombre);
  const col = {
    id: idx('id'),
    nombre: idx('nombre'),
    partido: idx('partido'),
    municipio: idx('municipio'),
    cp: idx('cp'),
    latitud: idx('latitud'),
    longitud: idx('longitud'),
  };
  if (col.nombre < 0 || col.partido < 0 || col.id < 0) {
    throw new Error('El CSV debe tener las columnas id, nombre y partido');
  }

  // Departamentos de la provincia, indexados por nombre normalizado
  const { rows: deps } = await pool.query(
    `SELECT d.id_departamento, d.nombre_departamento
       FROM departamento d
       JOIN provincia p ON p.id_provincia = d.id_provincia
      WHERE upper(p.descripcion) = $1`,
    [PROVINCIA],
  );
  const mapaDeps = new Map(
    deps.map((d) => [normalizar(d.nombre_departamento), d.id_departamento]),
  );
  console.log(`Departamentos de ${PROVINCIA} en la base: ${deps.length}`);

  const faltantes = new Set();
  const filas = [];
  let sinDepto = 0;

  for (const linea of lineas.slice(1)) {
    const c = parseLinea(linea);
    const nombre = (c[col.nombre] || '').trim();
    if (!nombre) continue;

    const id_departamento = mapaDeps.get(normalizar(c[col.partido]));
    if (!id_departamento) {
      faltantes.add(c[col.partido]);
      sinDepto++;
      continue;
    }

    filas.push({
      origen_id: numeroONull(c[col.id]),
      id_departamento,
      nombre,
      municipio: c[col.municipio] || null,
      cp: c[col.cp] || null,
      latitud: numeroONull(c[col.latitud]),
      longitud: numeroONull(c[col.longitud]),
    });
  }

  if (faltantes.size > 0) {
    console.warn(
      `\nPartidos del CSV que NO existen como departamento en la base (sus localidades se omiten):\n  - ${[...faltantes].join('\n  - ')}`,
    );
    console.warn(
      'Creálos desde la app (Agregar departamento) y volvé a correr el script.\n',
    );
  }

  console.log(`Localidades listas para cargar: ${filas.length} (omitidas por departamento faltante: ${sinDepto})`);

  if (dryRun) {
    console.log('--dry-run: no se escribió nada en la base.');
    return;
  }

  const client = await pool.connect();
  let insertadas = 0;
  try {
    await client.query('BEGIN');
    for (const f of filas) {
      const r = await client.query(
        `INSERT INTO localidad
           (id_departamento, nombre, municipio, cp, latitud, longitud, origen_id)
         VALUES ($1, $2, $3, $4, $5, $6, $7)
         ON CONFLICT DO NOTHING`,
        [
          f.id_departamento,
          f.nombre,
          f.municipio,
          f.cp,
          f.latitud,
          f.longitud,
          f.origen_id,
        ],
      );
      insertadas += r.rowCount;
    }
    await client.query('COMMIT');
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }

  console.log(`Listo. Localidades nuevas insertadas: ${insertadas} de ${filas.length}.`);
};

main()
  .catch((err) => {
    console.error('Error al importar localidades:', err.message);
    process.exitCode = 1;
  })
  .finally(() => pool.end());
