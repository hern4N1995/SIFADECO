// src/pages/AuditoriaPage.jsx
// Registro de auditoría general. Solo superadmin (rol 4). Solo lectura: no se corrige.
import { useEffect, useState } from 'react';
import Select from 'react-select';
import { HiOutlineShieldCheck } from 'react-icons/hi2';
import api from '../services/api.js';

const LIMIT = 50;
const METODOS = ['', 'POST', 'PUT', 'PATCH', 'DELETE'];

const opcionesMetodo = METODOS.map((m) => ({ value: m, label: m || 'Todas' }));

// Color de la etiqueta según la acción
const estiloMetodo = {
  POST: 'bg-green-100 text-green-800',
  PUT: 'bg-amber-100 text-amber-800',
  PATCH: 'bg-amber-100 text-amber-800',
  DELETE: 'bg-red-100 text-red-700',
};

const estiloEstado = (status) => {
  const s = Number(status);
  if (!s) return 'bg-gray-100 text-gray-600';
  if (s < 300) return 'bg-green-100 text-green-800';
  if (s < 500) return 'bg-amber-100 text-amber-800';
  return 'bg-red-100 text-red-700';
};

const inputClass =
  'w-full border-2 border-gray-200 rounded-lg px-4 py-3 text-sm bg-gray-50 transition-all duration-200 focus:border-green-500 focus:ring-4 focus:ring-green-100 focus:outline-none hover:border-green-300';

const formatearFecha = (valor) => {
  if (!valor) return '—';
  const d = new Date(valor);
  return Number.isNaN(d.getTime()) ? String(valor) : d.toLocaleString('es-AR');
};

const nombreUsuario = (fila) => {
  if (!fila.id_usuario) return 'Sin sesión';
  const nombre = [fila.nombre, fila.apellido].filter(Boolean).join(' ');
  return nombre || fila.email || `Usuario ${fila.id_usuario}`;
};

const textoDetalles = (detalles) => {
  if (!detalles) return '';
  return typeof detalles === 'string' ? detalles : JSON.stringify(detalles);
};

/* ---------- SelectField (mismo estilo que el resto de las vistas) ---------- */
function SelectField({ label, value, onChange, options, placeholder }) {
  const customStyles = {
    control: (base, state) => ({
      ...base,
      minHeight: '48px',
      height: '48px',
      fontSize: '14px',
      borderRadius: '0.5rem',
      backgroundColor: '#f9fafb',
      border: `2px solid ${state.isFocused ? '#22c55e' : '#e5e7eb'}`,
      boxShadow: state.isFocused ? '0 0 0 4px rgba(34,197,94,0.15)' : 'none',
      '&:hover': { borderColor: '#86efac' },
    }),
    valueContainer: (base) => ({ ...base, height: '48px', padding: '0 16px' }),
    input: (base) => ({ ...base, margin: 0, padding: 0 }),
    indicatorsContainer: (base) => ({ ...base, height: '48px' }),
    option: (base, { isFocused }) => ({
      ...base,
      fontSize: '14px',
      padding: '10px 16px',
      backgroundColor: isFocused ? '#d1fae5' : '#fff',
      color: isFocused ? '#065f46' : '#111827',
    }),
    menu: (base) => ({ ...base, borderRadius: '0.5rem', boxShadow: '0 10px 15px -3px rgba(0,0,0,0.08)' }),
  };

  return (
    <div className="flex flex-col">
      {label && <label className="mb-2 font-semibold text-gray-700 text-sm">{label}</label>}
      <Select
        value={value ?? null}
        onChange={(sel) => onChange(sel ?? null)}
        options={options}
        placeholder={placeholder}
        styles={customStyles}
        isSearchable={false}
        noOptionsMessage={() => 'Sin opciones'}
        components={{ IndicatorSeparator: () => null }}
      />
    </div>
  );
}

export default function AuditoriaPage() {
  const [filas, setFilas] = useState([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [filtros, setFiltros] = useState({ metodo: '', ruta: '', desde: '', hasta: '' });
  const [aplicados, setAplicados] = useState(filtros);

  useEffect(() => {
    let cancelado = false;

    const cargar = async () => {
      try {
        setLoading(true);
        const params = { page, limit: LIMIT };
        Object.entries(aplicados).forEach(([k, v]) => {
          if (v) params[k] = v;
        });
        const { data } = await api.get('/auditoria', { params });
        if (cancelado) return;
        setFilas(Array.isArray(data?.data) ? data.data : []);
        setTotal(Number(data?.total) || 0);
        setError(null);
      } catch (err) {
        if (cancelado) return;
        console.error('[Auditoria] Error al cargar:', err);
        setError(err.response?.data?.message || 'No se pudo cargar la auditoría');
        setFilas([]);
      } finally {
        if (!cancelado) setLoading(false);
      }
    };

    cargar();
    return () => {
      cancelado = true;
    };
  }, [page, aplicados]);

  const totalPaginas = Math.max(Math.ceil(total / LIMIT), 1);

  const aplicarFiltros = (e) => {
    e.preventDefault();
    setPage(1);
    setAplicados(filtros);
  };

  const limpiar = () => {
    const vacio = { metodo: '', ruta: '', desde: '', hasta: '' };
    setFiltros(vacio);
    setPage(1);
    setAplicados(vacio);
  };

  const botonPagina = (deshabilitado) =>
    `px-3 py-1.5 rounded-full text-xs font-semibold transition ${
      deshabilitado
        ? 'bg-slate-200 text-slate-500 cursor-not-allowed'
        : 'bg-white text-green-700 border border-green-700 hover:bg-green-50'
    }`;

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100 px-4 sm:py-8 py-6">
      <div className="max-w-7xl mx-auto space-y-6">
        <div className="text-center">
          <h1 className="inline-flex items-center gap-2 text-2xl md:text-3xl font-extrabold text-gray-800 drop-shadow">
            <HiOutlineShieldCheck className="text-green-700" aria-hidden="true" />
            Auditoría
          </h1>
          <p className="text-sm text-gray-500 mt-2 max-w-3xl mx-auto">
            Registro de todas las altas, modificaciones y bajas realizadas en el sistema. Es de solo
            lectura. Para corregir datos cargados, usá Correcciones de carga.
          </p>
        </div>

        {/* Filtros */}
        <form
          onSubmit={aplicarFiltros}
          className="bg-white rounded-xl shadow-xl border border-gray-100 p-4 sm:p-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 items-end"
        >
          <SelectField
            label="Acción"
            value={opcionesMetodo.find((o) => o.value === filtros.metodo) || opcionesMetodo[0]}
            onChange={(sel) => setFiltros({ ...filtros, metodo: sel?.value || '' })}
            options={opcionesMetodo}
            placeholder="Todas"
          />
          <div className="flex flex-col">
            <label className="mb-2 font-semibold text-gray-700 text-sm">Ruta contiene</label>
            <input
              type="text"
              value={filtros.ruta}
              onChange={(e) => setFiltros({ ...filtros, ruta: e.target.value })}
              placeholder="ej: decomisos"
              className={inputClass}
            />
          </div>
          <div className="flex flex-col">
            <label className="mb-2 font-semibold text-gray-700 text-sm">Desde</label>
            <input
              type="date"
              value={filtros.desde}
              onChange={(e) => setFiltros({ ...filtros, desde: e.target.value })}
              className={inputClass}
            />
          </div>
          <div className="flex flex-col">
            <label className="mb-2 font-semibold text-gray-700 text-sm">Hasta</label>
            <input
              type="date"
              value={filtros.hasta}
              onChange={(e) => setFiltros({ ...filtros, hasta: e.target.value })}
              className={inputClass}
            />
          </div>
          <div className="flex gap-2">
            <button
              type="submit"
              className="flex-1 px-4 py-3 rounded-lg font-semibold transition shadow bg-green-600 text-white hover:bg-green-700"
            >
              Filtrar
            </button>
            <button
              type="button"
              onClick={limpiar}
              className="px-4 py-3 rounded-lg font-semibold transition bg-slate-100 text-slate-700 hover:bg-slate-200"
            >
              Limpiar
            </button>
          </div>
        </form>

        {error && (
          <div className="rounded-lg bg-red-50 border border-red-200 text-red-700 px-4 py-3">{error}</div>
        )}

        {/* Tabla */}
        <div className="bg-white rounded-xl shadow-xl border border-gray-100 overflow-x-auto">
          <table className="min-w-full text-sm text-gray-700">
            <thead className="bg-green-700 text-white uppercase tracking-wider text-xs">
              <tr>
                <th className="px-4 py-3 text-left font-semibold">Fecha</th>
                <th className="px-4 py-3 text-left font-semibold">Usuario</th>
                <th className="px-4 py-3 text-left font-semibold">Rol</th>
                <th className="px-4 py-3 text-left font-semibold">Acción</th>
                <th className="px-4 py-3 text-left font-semibold">Ruta</th>
                <th className="px-4 py-3 text-left font-semibold">Estado</th>
                <th className="px-4 py-3 text-left font-semibold">IP</th>
                <th className="px-4 py-3 text-left font-semibold">Detalle</th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
              {loading && (
                <tr>
                  <td colSpan={8} className="px-4 py-8 text-center text-gray-500">
                    <span className="inline-flex items-center gap-2">
                      <span className="animate-spin rounded-full h-5 w-5 border-b-2 border-green-700" />
                      Cargando...
                    </span>
                  </td>
                </tr>
              )}
              {!loading && filas.length === 0 && (
                <tr>
                  <td colSpan={8} className="px-4 py-8 text-center text-gray-500">
                    No hay registros para los filtros seleccionados.
                  </td>
                </tr>
              )}
              {!loading &&
                filas.map((fila) => (
                  <tr key={fila.id_audit} className="align-top hover:bg-green-50 transition-colors">
                    <td className="px-4 py-3 whitespace-nowrap">{formatearFecha(fila.fecha)}</td>
                    <td className="px-4 py-3">{nombreUsuario(fila)}</td>
                    <td className="px-4 py-3">{fila.rol ?? '—'}</td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-block px-2 py-0.5 rounded-full text-xs font-semibold ${
                          estiloMetodo[fila.metodo] || 'bg-gray-100 text-gray-700'
                        }`}
                      >
                        {fila.metodo}
                      </span>
                    </td>
                    <td className="px-4 py-3 break-all">{fila.ruta}</td>
                    <td className="px-4 py-3">
                      <span className={`inline-block px-2 py-0.5 rounded-full text-xs font-semibold ${estiloEstado(fila.status)}`}>
                        {fila.status ?? '—'}
                      </span>
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">{fila.ip || '—'}</td>
                    <td className="px-4 py-3 max-w-xs">
                      {fila.detalles ? (
                        <code className="block text-xs break-all bg-slate-50 border border-slate-200 rounded px-2 py-1 text-slate-700">
                          {textoDetalles(fila.detalles)}
                        </code>
                      ) : (
                        '—'
                      )}
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>

        {/* Paginación */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3 text-sm text-gray-600">
          <span>
            {total} registro{total === 1 ? '' : 's'} · página {page} de {totalPaginas}
          </span>
          <div className="flex gap-2">
            <button
              type="button"
              disabled={page <= 1 || loading}
              onClick={() => setPage((p) => Math.max(p - 1, 1))}
              className={botonPagina(page <= 1 || loading)}
            >
              ← Anterior
            </button>
            <button
              type="button"
              disabled={page >= totalPaginas || loading}
              onClick={() => setPage((p) => p + 1)}
              className={botonPagina(page >= totalPaginas || loading)}
            >
              Siguiente →
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
