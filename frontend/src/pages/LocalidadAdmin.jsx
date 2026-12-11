// src/pages/LocalidadAdmin.jsx
import { useState, useEffect, useMemo } from 'react';
import api from 'src/services/api';

const FORM_VACIO = {
  id: null,
  id_provincia: '',
  id_departamento: '',
  nombre: '',
  municipio: '',
  cp: '',
  latitud: '',
  longitud: '',
};

const normalizar = (s) =>
  String(s || '')
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '');

const ITEMS_POR_PAGINA = 15;

export default function LocalidadAdmin() {
  const [registros, setRegistros] = useState([]);
  const [departamentos, setDepartamentos] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [feedback, setFeedback] = useState('');
  const [busqueda, setBusqueda] = useState('');
  const [filtroDepto, setFiltroDepto] = useState('');
  const [pagina, setPagina] = useState(1);

  const [modalAbierto, setModalAbierto] = useState(false);
  const [form, setForm] = useState(FORM_VACIO);
  const [errorForm, setErrorForm] = useState('');
  const [guardando, setGuardando] = useState(false);

  const mostrarFeedback = (msg) => {
    setFeedback(msg);
    setTimeout(() => setFeedback(''), 4000);
  };

  const cargarTodo = async () => {
    setCargando(true);
    try {
      const [resLoc, resDeps] = await Promise.all([
        api.get('/localidades', { timeout: 10000 }),
        api.get('/departamentos', { timeout: 10000 }),
      ]);
      setRegistros(Array.isArray(resLoc.data) ? resLoc.data : []);
      setDepartamentos(Array.isArray(resDeps.data) ? resDeps.data : []);
    } catch (err) {
      console.error('Error al cargar localidades:', err);
      mostrarFeedback('❌ Error al conectar con el servidor.');
    } finally {
      setCargando(false);
    }
  };

  useEffect(() => {
    cargarTodo();
  }, []);

  useEffect(() => {
    setPagina(1);
  }, [busqueda, filtroDepto]);

  // Provincias que tienen departamentos (salen de la base)
  const provincias = useMemo(() => {
    const mapa = new Map();
    departamentos.forEach((d) => {
      if (d.id_provincia != null && !mapa.has(String(d.id_provincia))) {
        mapa.set(String(d.id_provincia), d.provincia);
      }
    });
    return [...mapa.entries()]
      .map(([id, nombre]) => ({ id, nombre }))
      .sort((a, b) => a.nombre.localeCompare(b.nombre));
  }, [departamentos]);

  // Departamentos de la provincia elegida en el formulario
  const departamentosDelForm = useMemo(
    () =>
      departamentos.filter(
        (d) => String(d.id_provincia) === String(form.id_provincia),
      ),
    [departamentos, form.id_provincia],
  );

  const filtrados = useMemo(() => {
    const q = normalizar(busqueda);
    return registros.filter((r) => {
      if (filtroDepto && String(r.id_departamento) !== String(filtroDepto)) {
        return false;
      }
      if (!q) return true;
      return (
        normalizar(r.nombre).includes(q) ||
        normalizar(r.departamento).includes(q) ||
        normalizar(r.provincia).includes(q) ||
        normalizar(r.municipio).includes(q)
      );
    });
  }, [registros, busqueda, filtroDepto]);

  const totalPaginas = Math.max(1, Math.ceil(filtrados.length / ITEMS_POR_PAGINA));
  const visibles = filtrados.slice(
    (pagina - 1) * ITEMS_POR_PAGINA,
    pagina * ITEMS_POR_PAGINA,
  );

  const abrirAlta = () => {
    // si hay un departamento filtrado en la tabla, se toma su provincia por defecto
    const deptoFiltrado = departamentos.find(
      (d) => String(d.id_departamento) === String(filtroDepto),
    );
    setForm({
      ...FORM_VACIO,
      id_provincia: deptoFiltrado ? String(deptoFiltrado.id_provincia) : '',
      id_departamento: deptoFiltrado ? String(deptoFiltrado.id_departamento) : '',
    });
    setErrorForm('');
    setModalAbierto(true);
  };

  const abrirEdicion = (r) => {
    setForm({
      id: r.id,
      id_provincia: String(r.id_provincia ?? ''),
      id_departamento: String(r.id_departamento ?? ''),
      nombre: r.nombre ?? '',
      municipio: r.municipio ?? '',
      cp: r.cp ?? '',
      latitud: r.latitud ?? '',
      longitud: r.longitud ?? '',
    });
    setErrorForm('');
    setModalAbierto(true);
  };

  const cerrarModal = () => {
    if (guardando) return;
    setModalAbierto(false);
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  // Cambiar de provincia limpia el departamento (son dependientes)
  const handleProvinciaChange = (e) => {
    const value = e.target.value;
    setForm((prev) => ({ ...prev, id_provincia: value, id_departamento: '' }));
  };

  const guardar = async (e) => {
    e.preventDefault();
    setErrorForm('');

    if (!form.id_provincia) return setErrorForm('Seleccione una provincia.');
    if (!form.id_departamento) return setErrorForm('Seleccione un departamento.');
    if (!form.nombre.trim()) return setErrorForm('Ingrese el nombre de la localidad.');

    const payload = {
      nombre: form.nombre,
      id_departamento: Number(form.id_departamento),
      municipio: form.municipio,
      cp: form.cp,
      latitud: form.latitud === '' ? null : Number(form.latitud),
      longitud: form.longitud === '' ? null : Number(form.longitud),
    };

    setGuardando(true);
    try {
      if (form.id) {
        await api.put(`/localidades/${form.id}`, payload, { timeout: 10000 });
        mostrarFeedback('✅ Localidad actualizada.');
      } else {
        await api.post('/localidades', payload, { timeout: 10000 });
        mostrarFeedback('✅ Localidad agregada.');
      }
      setModalAbierto(false);
      await cargarTodo();
    } catch (err) {
      setErrorForm(
        err?.response?.data?.error || err?.message || 'Error al guardar.',
      );
    } finally {
      setGuardando(false);
    }
  };

  const eliminar = async (r) => {
    if (!window.confirm(`¿Eliminar la localidad "${r.nombre}"?`)) return;
    try {
      await api.delete(`/localidades/${r.id}`, { timeout: 10000 });
      setRegistros((prev) => prev.filter((x) => x.id !== r.id));
      mostrarFeedback('✅ Localidad eliminada.');
    } catch (err) {
      mostrarFeedback(
        `❌ ${err?.response?.data?.error || 'Error al eliminar.'}`,
      );
    }
  };

  const inputClass =
    'w-full h-11 px-3 rounded-lg border-2 border-gray-200 bg-gray-50 text-sm focus:border-green-600 focus:outline-none';

  return (
    <div className="p-4 md:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <h1 className="text-2xl font-semibold text-gray-800">Localidades</h1>
        <button
          onClick={abrirAlta}
          className="bg-[#00902f] text-white px-4 py-2 rounded-md hover:bg-[#008d36]"
        >
          + Nueva localidad
        </button>
      </div>

      {feedback && (
        <div className="mb-4 text-sm px-3 py-2 rounded bg-gray-100 text-gray-800">
          {feedback}
        </div>
      )}

      <div className="flex flex-wrap gap-3 mb-4">
        <input
          type="text"
          placeholder="Buscar por localidad, departamento, provincia o municipio…"
          value={busqueda}
          onChange={(e) => setBusqueda(e.target.value)}
          className={`${inputClass} md:flex-1 min-w-[260px]`}
        />
        <select
          value={filtroDepto}
          onChange={(e) => setFiltroDepto(e.target.value)}
          className={`${inputClass} md:w-72`}
        >
          <option value="">Todos los departamentos</option>
          {departamentos.map((d) => (
            <option key={d.id_departamento} value={d.id_departamento}>
              {d.departamento} — {d.provincia}
            </option>
          ))}
        </select>
      </div>

      <div className="overflow-x-auto bg-white rounded-lg shadow">
        <table className="min-w-full text-sm text-gray-700">
          <thead className="bg-green-700 text-white uppercase tracking-wider text-xs">
            <tr>
              <th className="px-4 py-3 text-left">Provincia</th>
              <th className="px-4 py-3 text-left">Departamento</th>
              <th className="px-4 py-3 text-left">Localidad</th>
              <th className="px-4 py-3 text-left">Municipio</th>
              <th className="px-4 py-3 text-left">CP</th>
              <th className="px-4 py-3 text-right">Acciones</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-200">
            {cargando && (
              <tr>
                <td colSpan={6} className="px-4 py-6 text-center text-gray-500">
                  Cargando…
                </td>
              </tr>
            )}
            {!cargando && visibles.length === 0 && (
              <tr>
                <td colSpan={6} className="px-4 py-6 text-center text-gray-500">
                  No hay localidades para mostrar.
                </td>
              </tr>
            )}
            {!cargando &&
              visibles.map((r) => (
                <tr key={r.id} className="hover:bg-gray-50">
                  <td className="px-4 py-2">{r.provincia}</td>
                  <td className="px-4 py-2">{r.departamento}</td>
                  <td className="px-4 py-2 font-medium">{r.nombre}</td>
                  <td className="px-4 py-2">{r.municipio || '—'}</td>
                  <td className="px-4 py-2">{r.cp || '—'}</td>
                  <td className="px-4 py-2 text-right whitespace-nowrap">
                    <button
                      onClick={() => abrirEdicion(r)}
                      className="text-green-700 hover:underline mr-3"
                    >
                      ✏️ Editar
                    </button>
                    <button
                      onClick={() => eliminar(r)}
                      className="text-red-600 hover:underline"
                    >
                      🗑️ Eliminar
                    </button>
                  </td>
                </tr>
              ))}
          </tbody>
        </table>
      </div>

      {totalPaginas > 1 && (
        <div className="mt-4 flex items-center justify-center gap-3 text-sm">
          <button
            onClick={() => setPagina((p) => Math.max(1, p - 1))}
            disabled={pagina === 1}
            className="px-3 py-1 rounded border border-green-700 text-green-700 disabled:opacity-40"
          >
            ← Anterior
          </button>
          <span>
            Página {pagina} de {totalPaginas} ({filtrados.length} localidades)
          </span>
          <button
            onClick={() => setPagina((p) => Math.min(totalPaginas, p + 1))}
            disabled={pagina === totalPaginas}
            className="px-3 py-1 rounded border border-green-700 text-green-700 disabled:opacity-40"
          >
            Siguiente →
          </button>
        </div>
      )}

      {modalAbierto && (
        <div className="fixed inset-0 z-50 flex items-center justify-center">
          <div className="absolute inset-0 bg-black opacity-30" onClick={cerrarModal} />
          <form
            onSubmit={guardar}
            className="relative bg-white rounded-lg shadow-lg p-6 w-full max-w-lg z-10"
          >
            <button
              type="button"
              onClick={cerrarModal}
              className="absolute top-3 right-3 text-gray-500 hover:text-gray-700"
            >
              ✖
            </button>
            <h3 className="text-lg font-semibold mb-4">
              {form.id ? 'Editar localidad' : 'Nueva localidad'}
            </h3>

            <label className="block text-sm font-medium text-gray-700 mb-1">
              Provincia *
            </label>
            <select
              name="id_provincia"
              value={form.id_provincia}
              onChange={handleProvinciaChange}
              className={`${inputClass} mb-3`}
            >
              <option value="">Seleccione una provincia</option>
              {provincias.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.nombre}
                </option>
              ))}
            </select>

            <label className="block text-sm font-medium text-gray-700 mb-1">
              Departamento *
            </label>
            <select
              name="id_departamento"
              value={form.id_departamento}
              onChange={handleChange}
              disabled={!form.id_provincia}
              className={`${inputClass} mb-3 disabled:opacity-60`}
            >
              <option value="">
                {form.id_provincia
                  ? 'Seleccione un departamento'
                  : 'Primero seleccione una provincia'}
              </option>
              {departamentosDelForm.map((d) => (
                <option key={d.id_departamento} value={d.id_departamento}>
                  {d.departamento}
                </option>
              ))}
            </select>

            <label className="block text-sm font-medium text-gray-700 mb-1">
              Nombre de la localidad *
            </label>
            <input
              name="nombre"
              value={form.nombre}
              onChange={handleChange}
              className={`${inputClass} mb-3`}
              placeholder="Ej. Goya"
            />

            <label className="block text-sm font-medium text-gray-700 mb-1">
              Municipio (opcional)
            </label>
            <input
              name="municipio"
              value={form.municipio}
              onChange={handleChange}
              className={`${inputClass} mb-3`}
            />

            <div className="grid grid-cols-3 gap-3 mb-3">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">CP</label>
                <input
                  name="cp"
                  value={form.cp}
                  onChange={handleChange}
                  className={inputClass}
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Latitud</label>
                <input
                  name="latitud"
                  type="number"
                  step="any"
                  value={form.latitud}
                  onChange={handleChange}
                  className={inputClass}
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Longitud</label>
                <input
                  name="longitud"
                  type="number"
                  step="any"
                  value={form.longitud}
                  onChange={handleChange}
                  className={inputClass}
                />
              </div>
            </div>

            {errorForm && (
              <p className="text-sm text-red-600 mb-3">{errorForm}</p>
            )}

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={cerrarModal}
                className="px-4 py-2 rounded-md border border-gray-300 text-gray-700"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={guardando}
                className="px-4 py-2 rounded-md bg-[#00902f] text-white hover:bg-[#008d36] disabled:opacity-60"
              >
                {guardando ? 'Guardando…' : 'Guardar'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
