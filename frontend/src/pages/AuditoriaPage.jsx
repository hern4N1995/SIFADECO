// src/pages/AuditoriaPage.jsx
// Registro de auditoría general. Solo superadmin (rol 4). Solo lectura: no se corrige.
// Clic en un registro: resumen con el detalle de la operación.
import { useEffect, useState } from 'react';
import Select from 'react-select';
import {
  HiOutlineShieldCheck,
  HiOutlineUser,
  HiOutlineClock,
  HiOutlineGlobeAlt,
  HiOutlineComputerDesktop,
  HiOutlineDocumentText,
  HiOutlineXMark,
} from 'react-icons/hi2';
import api from '../services/api.js';
import ModalAccessible from '../components/ModalAccessible';
import PageTitle from '../components/PageTitle';
import TableSkeleton from '../components/TableSkeleton';
import { esClicDeFila } from '../utils/navigation';

const LIMIT = 10;
const METODOS = ['', 'POST', 'PUT', 'PATCH', 'DELETE'];

// Nombre amigable de cada acción (el método HTTP queda como referencia)
const ACCIONES = {
  POST: { texto: 'Alta', estilo: 'bg-green-100 text-green-800' },
  PUT: { texto: 'Modificación', estilo: 'bg-amber-100 text-amber-800' },
  PATCH: { texto: 'Modificación', estilo: 'bg-amber-100 text-amber-800' },
  DELETE: { texto: 'Baja', estilo: 'bg-red-100 text-red-700' },
};
const opcionesMetodo = METODOS.map((m) => ({
  value: m,
  label: m ? `${ACCIONES[m].texto} (${m})` : 'Todas',
}));

const ROLES = { 1: 'Administrador', 2: 'Supervisor', 3: 'Usuario', 4: 'Superadmin' };

const estadoInfo = (status) => {
  const s = Number(status);
  if (!s) return { texto: 'Sin dato', estilo: 'bg-gray-100 text-gray-600' };
  if (s < 300) return { texto: 'Correcto', estilo: 'bg-green-100 text-green-800' };
  if (s < 500) return { texto: 'Rechazado', estilo: 'bg-amber-100 text-amber-800' };
  return { texto: 'Error del servidor', estilo: 'bg-red-100 text-red-700' };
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

// "/api/tropas/123/detalle" -> { modulo: "Tropas", id: "123", tramo: "tropas / 123 / detalle" }
const describirRuta = (ruta) => {
  const partes = String(ruta || '').replace(/^\/api\/?/, '').split('/').filter(Boolean);
  const modulo = partes[0] || '—';
  const id = partes.find((p) => /^\d+$/.test(p)) || null;
  const legible = modulo.replace(/[-_]/g, ' ');
  return {
    modulo: legible.charAt(0).toUpperCase() + legible.slice(1),
    id,
    tramo: partes.join(' / '),
  };
};

// Detalles guardados como JSON (texto u objeto)
const parsearDetalles = (detalles) => {
  if (!detalles) return null;
  if (typeof detalles === 'object') return detalles;
  try {
    return JSON.parse(detalles);
  } catch {
    return { texto: String(detalles) };
  }
};

const textoDetalles = (detalles) => {
  if (!detalles) return '';
  return typeof detalles === 'string' ? detalles : JSON.stringify(detalles);
};

// "id_tropa_detalle" -> "Id tropa detalle"
const etiquetaCampo = (clave) => {
  const t = String(clave).replace(/_/g, ' ');
  return t.charAt(0).toUpperCase() + t.slice(1);
};

const valorLegible = (v) => {
  if (v === null || v === undefined || v === '') return '—';
  if (typeof v === 'boolean') return v ? 'Sí' : 'No';
  return String(v);
};

// Navegador y sistema a partir del user-agent (aproximado)
const describirNavegador = (ua) => {
  if (!ua) return '—';
  const nav = /Edg\//.test(ua) ? 'Edge'
    : /OPR\/|Opera/.test(ua) ? 'Opera'
    : /Chrome\//.test(ua) ? 'Chrome'
    : /Firefox\//.test(ua) ? 'Firefox'
    : /Safari\//.test(ua) ? 'Safari'
    : 'Otro navegador';
  const so = /Windows/.test(ua) ? 'Windows'
    : /Android/.test(ua) ? 'Android'
    : /iPhone|iPad/.test(ua) ? 'iOS'
    : /Mac OS X/.test(ua) ? 'macOS'
    : /Linux/.test(ua) ? 'Linux'
    : 'otro sistema';
  return `${nav} en ${so}`;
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

/* ---------- Etiquetas ---------- */
const Etiqueta = ({ estilo, children, title }) => (
  <span
    className={`inline-block px-2 py-0.5 rounded-full text-xs font-semibold whitespace-nowrap ${estilo}`}
    title={title}
  >
    {children}
  </span>
);

const EtiquetaAccion = ({ metodo }) => {
  const a = ACCIONES[metodo] || { texto: metodo || '—', estilo: 'bg-gray-100 text-gray-700' };
  return (
    <Etiqueta estilo={a.estilo} title={metodo}>
      {a.texto}
    </Etiqueta>
  );
};

const EtiquetaEstado = ({ status }) => {
  const e = estadoInfo(status);
  return (
    <Etiqueta estilo={e.estilo} title={status ? `Código ${status}` : undefined}>
      {e.texto}
    </Etiqueta>
  );
};

/* ---------- Resumen del registro (modal) ---------- */
function ResumenRegistro({ fila, onClose }) {
  const ruta = describirRuta(fila.ruta);
  const detalles = parsearDetalles(fila.detalles);
  const truncado = detalles && detalles._truncado;
  const campos = detalles && !truncado ? Object.entries(detalles) : [];

  const Dato = ({ icono: Icono, titulo, children }) => (
    <div className="flex items-start gap-3 rounded-lg bg-slate-50 px-3 py-2.5">
      {Icono && <Icono size={18} className="mt-0.5 flex-shrink-0 text-green-700" aria-hidden="true" />}
      <div className="min-w-0">
        <p className="text-[11px] uppercase tracking-wide text-slate-500">{titulo}</p>
        <div className="text-sm font-medium text-slate-800 break-words">{children}</div>
      </div>
    </div>
  );

  return (
    <ModalAccessible onClose={onClose}>
      <section className="mx-auto w-full max-w-3xl bg-white rounded-xl shadow-xl ring-1 ring-slate-200">
        <header className="flex items-start justify-between gap-4 px-4 sm:px-6 py-4 border-b border-slate-200">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2 mb-1">
              <EtiquetaAccion metodo={fila.metodo} />
              <EtiquetaEstado status={fila.status} />
              <span className="text-xs text-slate-400">Registro #{fila.id_audit}</span>
            </div>
            <h2 className="text-lg sm:text-xl font-bold text-slate-800">
              {(ACCIONES[fila.metodo]?.texto || fila.metodo)} en {ruta.modulo}
              {ruta.id && <span className="text-slate-500 font-semibold"> · #{ruta.id}</span>}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex-shrink-0 rounded-md p-2 text-slate-500 hover:bg-slate-100"
            aria-label="Cerrar resumen"
          >
            <HiOutlineXMark size={22} />
          </button>
        </header>

        <div className="px-4 sm:px-6 py-5 space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Dato icono={HiOutlineClock} titulo="Fecha y hora">{formatearFecha(fila.fecha)}</Dato>
            <Dato icono={HiOutlineUser} titulo="Usuario">
              {nombreUsuario(fila)}
              {fila.rol != null && (
                <span className="block text-xs font-normal text-slate-500">
                  {ROLES[fila.rol] || `Rol ${fila.rol}`}
                  {fila.email ? ` · ${fila.email}` : ''}
                </span>
              )}
            </Dato>
            <Dato icono={HiOutlineDocumentText} titulo="Operación">
              <code className="text-xs bg-white border border-slate-200 rounded px-1.5 py-0.5">
                {fila.metodo} {fila.ruta}
              </code>
              <span className="block text-xs font-normal text-slate-500 mt-1">
                Respuesta del servidor: {fila.status ?? '—'}
              </span>
            </Dato>
            <Dato icono={HiOutlineGlobeAlt} titulo="Origen">
              {fila.ip || '—'}
              <span className="block text-xs font-normal text-slate-500" title={fila.user_agent || ''}>
                <HiOutlineComputerDesktop className="inline-block align-[-2px] mr-1" aria-hidden="true" />
                {describirNavegador(fila.user_agent)}
              </span>
            </Dato>
          </div>

          <div>
            <h3 className="text-sm font-semibold text-slate-700 mb-2">Datos enviados</h3>
            {!detalles && (
              <p className="text-sm text-slate-500 bg-slate-50 rounded-lg px-3 py-3">
                Esta operación no envió datos (por ejemplo, una baja por número de registro).
              </p>
            )}
            {truncado && (
              <>
                <p className="text-xs text-amber-700 mb-2">
                  Los datos eran muy extensos y se guardaron recortados.
                </p>
                <pre className="text-xs bg-slate-50 border border-slate-200 rounded-lg p-3 overflow-x-auto whitespace-pre-wrap break-all">
                  {detalles.preview}
                </pre>
              </>
            )}
            {campos.length > 0 && (
              <div className="overflow-hidden rounded-lg border border-slate-200">
                <table className="w-full text-sm">
                  <tbody className="divide-y divide-slate-100">
                    {campos.map(([clave, valor]) => (
                      <tr key={clave} className="align-top">
                        <th className="w-1/3 bg-slate-50 px-3 py-2 text-left font-medium text-slate-600">
                          {etiquetaCampo(clave)}
                        </th>
                        <td className="px-3 py-2 text-slate-800 break-words">
                          {valor !== null && typeof valor === 'object' ? (
                            <pre className="text-xs whitespace-pre-wrap break-all">
                              {JSON.stringify(valor, null, 2)}
                            </pre>
                          ) : (
                            valorLegible(valor)
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            <p className="mt-2 text-xs text-slate-400">
              Las contraseñas y datos sensibles se guardan ocultos (***).
            </p>
          </div>
        </div>

        <footer className="flex justify-end px-4 sm:px-6 py-3 border-t border-slate-200">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg font-semibold bg-slate-100 text-slate-700 hover:bg-slate-200 transition"
          >
            Cerrar
          </button>
        </footer>
      </section>
    </ModalAccessible>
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
  const [seleccion, setSeleccion] = useState(null);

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

  const abrir = (e, fila) => {
    if (esClicDeFila(e)) setSeleccion(fila);
  };

  // Paginación: primera, última y las vecinas de la actual (con "…")
  const paginas = (() => {
    const set = new Set([1, totalPaginas, page - 1, page, page + 1]);
    return [...set].filter((p) => p >= 1 && p <= totalPaginas).sort((a, b) => a - b);
  })();
  const botonPagina = (activo, deshabilitado) =>
    `min-w-[2rem] px-2.5 py-1 rounded-full text-xs font-semibold transition ${
      deshabilitado
        ? 'bg-slate-200 text-slate-500 cursor-not-allowed'
        : activo
          ? 'bg-green-700 text-white shadow'
          : 'bg-white text-green-700 border border-green-700 hover:bg-green-50'
    }`;

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100 px-4 sm:py-8 py-6">
      <div className="max-w-7xl mx-auto space-y-6">
        <PageTitle
          icon={HiOutlineShieldCheck}
          subtitle="Altas, modificaciones y bajas realizadas en el sistema (solo lectura). Hacé clic en un registro para ver el detalle."
          className=""
        >
          Auditoría
        </PageTitle>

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

        {loading ? (
          <TableSkeleton rows={LIMIT} columns={6} label="Cargando auditoría..." />
        ) : filas.length === 0 ? (
          <div className="bg-white rounded-xl shadow border border-gray-100 px-4 py-10 text-center text-gray-500">
            No hay registros para los filtros seleccionados.
          </div>
        ) : (
          <>
            {/* Desktop / tablet: tabla */}
            <div className="hidden sm:block bg-white rounded-xl shadow-xl border border-gray-100 overflow-x-auto">
              <table className="min-w-full text-sm text-gray-700">
                <thead className="bg-green-700 text-white text-[13px] font-semibold">
                  <tr>
                    <th className="px-4 py-3 text-left font-semibold">Fecha</th>
                    <th className="px-4 py-3 text-left font-semibold">Usuario</th>
                    <th className="px-4 py-3 text-left font-semibold">Acción</th>
                    <th className="px-4 py-3 text-left font-semibold">Módulo</th>
                    <th className="px-4 py-3 text-left font-semibold">Estado</th>
                    <th className="px-4 py-3 text-left font-semibold">Datos</th>
                  </tr>
                </thead>
                <tbody className="bg-white divide-y divide-gray-200">
                  {filas.map((fila) => {
                    const ruta = describirRuta(fila.ruta);
                    return (
                      <tr
                        key={fila.id_audit}
                        onClick={(e) => abrir(e, fila)}
                        className="align-top hover:bg-green-50 transition-colors cursor-pointer"
                      >
                        <td className="px-4 py-3 whitespace-nowrap">{formatearFecha(fila.fecha)}</td>
                        <td className="px-4 py-3">
                          <div className="font-medium text-gray-800">{nombreUsuario(fila)}</div>
                          {fila.rol != null && (
                            <div className="text-xs text-gray-500">{ROLES[fila.rol] || `Rol ${fila.rol}`}</div>
                          )}
                        </td>
                        <td className="px-4 py-3">
                          <EtiquetaAccion metodo={fila.metodo} />
                        </td>
                        <td className="px-4 py-3">
                          <div className="font-medium text-gray-800">
                            {ruta.modulo}
                            {ruta.id && <span className="text-gray-500"> #{ruta.id}</span>}
                          </div>
                          <div className="text-xs text-gray-400 break-all">{fila.ruta}</div>
                        </td>
                        <td className="px-4 py-3">
                          <EtiquetaEstado status={fila.status} />
                        </td>
                        <td className="px-4 py-3 max-w-[16rem]">
                          {fila.detalles ? (
                            <span className="block truncate text-xs text-slate-500" title="Clic para ver el detalle">
                              {textoDetalles(fila.detalles)}
                            </span>
                          ) : (
                            <span className="text-xs text-slate-400">—</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile: tarjetas */}
            <div className="sm:hidden space-y-3">
              {filas.map((fila) => {
                const ruta = describirRuta(fila.ruta);
                return (
                  <div
                    key={fila.id_audit}
                    onClick={(e) => abrir(e, fila)}
                    className="bg-white rounded-xl shadow ring-1 ring-slate-200 p-4 cursor-pointer active:bg-green-50"
                  >
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <EtiquetaAccion metodo={fila.metodo} />
                      <span className="text-xs text-slate-500">{formatearFecha(fila.fecha)}</span>
                    </div>
                    <p className="font-semibold text-slate-800">
                      {ruta.modulo}
                      {ruta.id && <span className="text-slate-500"> #{ruta.id}</span>}
                    </p>
                    <p className="text-sm text-slate-600">{nombreUsuario(fila)}</p>
                    <div className="mt-2">
                      <EtiquetaEstado status={fila.status} />
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}

        {/* Paginación */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3 text-sm text-gray-600">
          <span>
            {total} registro{total === 1 ? '' : 's'} · página {page} de {totalPaginas}
          </span>
          <div className="flex flex-wrap items-center justify-center gap-1.5">
            <button
              type="button"
              disabled={page <= 1 || loading}
              onClick={() => setPage((p) => Math.max(p - 1, 1))}
              className={botonPagina(false, page <= 1 || loading)}
            >
              ← Anterior
            </button>
            {paginas.map((p, i) => (
              <span key={p} className="flex items-center gap-1.5">
                {i > 0 && paginas[i - 1] + 1 < p && <span className="text-slate-400 text-xs">…</span>}
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => setPage(p)}
                  className={botonPagina(p === page, false)}
                >
                  {p}
                </button>
              </span>
            ))}
            <button
              type="button"
              disabled={page >= totalPaginas || loading}
              onClick={() => setPage((p) => p + 1)}
              className={botonPagina(false, page >= totalPaginas || loading)}
            >
              Siguiente →
            </button>
          </div>
        </div>
      </div>

      {seleccion && <ResumenRegistro fila={seleccion} onClose={() => setSeleccion(null)} />}
    </div>
  );
}
