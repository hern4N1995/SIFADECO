// src/pages/LocalidadAdmin.jsx
import { useState, useEffect, useMemo } from 'react';
import Select from 'react-select';
import api from 'src/services/api';
import { useConfirm } from 'src/components/useConfirm';
import AppNotification from 'src/components/AppNotification';
import { HiOutlineBarsArrowDown, HiOutlineBarsArrowUp, HiOutlineCalendarDays, HiOutlineClock, HiOutlineMapPin, HiOutlinePencilSquare, HiOutlinePlus, HiOutlineTrash, HiXMark } from 'react-icons/hi2';

/* ---------- SelectField (estilos consistentes) ---------- */
function SelectField({
  label,
  value,
  onChange,
  options,
  placeholder,
  maxMenuHeight = 200,
  isDisabled = false,
}) {
  const [isFocusing, setIsFocusing] = useState(false);
  const customStyles = {
    control: (base, state) => ({
      ...base,
      height: '48px',
      minHeight: '48px',
      paddingLeft: '16px',
      paddingRight: '16px',
      backgroundColor: '#f9fafb',
      border: '2px solid #e5e7eb',
      borderRadius: '0.5rem',
      boxShadow: isFocusing
        ? '0 0 0 1px #000'
        : state.isFocused
        ? '0 0 0 4px #d1fae5'
        : 'none',
      transition: 'all 100ms ease',
      '&:hover': { borderColor: '#6ee7b7' },
      '&:focus-within': { borderColor: '#10b981' },
      display: 'flex',
      alignItems: 'center',
      cursor: isDisabled ? 'not-allowed' : 'default',
      opacity: isDisabled ? 0.85 : 1,
      fontSize: '14px',
    }),
    valueContainer: (base) => ({
      ...base,
      padding: '0 0 0 2px',
      display: 'flex',
      alignItems: 'center',
    }),
    singleValue: (base) => ({
      ...base,
      fontSize: '14px',
      color: '#111827',
      margin: 0,
    }),
    placeholder: (base) => ({
      ...base,
      fontSize: '14px',
      color: '#6b7280',
      margin: 0,
    }),
    option: (base, { isFocused }) => ({
      ...base,
      fontSize: '14px',
      padding: '10px 16px',
      backgroundColor: isFocused ? '#d1fae5' : '#fff',
      color: isFocused ? '#065f46' : '#111827',
    }),
    indicatorsContainer: (base) => ({ ...base, height: '48px' }),
    menu: (base) => ({
      ...base,
      borderRadius: '0.5rem',
      boxShadow: '0 10px 15px -3px rgba(0,0,0,0.08)',
    }),
  };

  return (
    <div className="flex flex-col">
      {label && (
        <label className="mb-2 font-semibold text-gray-700 text-sm">
          {label}
        </label>
      )}
      <Select
        value={value ?? null}
        onChange={(sel) => onChange(sel ?? null)}
        options={options}
        placeholder={placeholder}
        maxMenuHeight={maxMenuHeight}
        styles={customStyles}
        noOptionsMessage={() => 'Sin opciones'}
        components={{ IndicatorSeparator: () => null }}
        isDisabled={isDisabled}
        onFocus={() => {
          if (!isDisabled) {
            setIsFocusing(true);
            setTimeout(() => setIsFocusing(false), 50);
          }
        }}
      />
    </div>
  );
}

/* ---------- Modal simple ---------- */
function Modal({ title, children, onClose }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3">
      <div className="absolute inset-0 bg-black opacity-30" onClick={onClose} />
      <div className="relative bg-white rounded-lg shadow-lg p-6 w-full max-w-2xl max-h-[calc(100vh-1.5rem)] overflow-y-auto z-10">
        <button
          type="button"
          onClick={onClose}
          className="absolute top-3 right-3 text-gray-500 hover:text-gray-700"
        >
          <HiXMark size={20} aria-hidden="true" />
        </button>
        {title && <h3 className="text-lg font-semibold mb-4">{title}</h3>}
        {children}
      </div>
    </div>
  );
}

/* ---------- Paginación compacta ---------- */
const Paginacion = ({ currentPage, totalPages, onPageChange }) => {
  const goPrev = () => currentPage > 1 && onPageChange(currentPage - 1);
  const goNext = () =>
    currentPage < totalPages && onPageChange(currentPage + 1);

  const renderPages = () => {
    const paginasAMostrar = new Set();
    paginasAMostrar.add(1);
    if (totalPages > 1) paginasAMostrar.add(totalPages);
    if (currentPage > 1) paginasAMostrar.add(currentPage - 1);
    paginasAMostrar.add(currentPage);
    if (currentPage < totalPages) paginasAMostrar.add(currentPage + 1);
    const paginas = Array.from(paginasAMostrar).sort((a, b) => a - b);

    const pages = [];
    for (let i = 0; i < paginas.length; i++) {
      const page = paginas[i];
      const prev = paginas[i - 1];
      if (i > 0 && page - prev > 1) {
        pages.push(
          <span key={`ellipsis-${i}`} className="text-slate-500 text-sm">
            …
          </span>
        );
      }
      pages.push(
        <button
          key={page}
          onClick={() => onPageChange(page)}
          className={`px-3 py-1 rounded-full text-sm font-semibold transition ${
            page === currentPage
              ? 'bg-green-700 text-white shadow'
              : 'bg-white text-green-700 border border-green-700 hover:bg-green-50'
          }`}
        >
          {page}
        </button>
      );
    }
    return pages;
  };

  return (
    <div className="mt-6 flex justify-center items-center gap-2 flex-wrap">
      <button
        onClick={goPrev}
        disabled={currentPage === 1}
        className={`px-3 py-1 rounded-full text-sm font-semibold transition ${
          currentPage === 1
            ? 'bg-slate-200 text-slate-500 cursor-not-allowed'
            : 'bg-white text-green-700 border border-green-700 hover:bg-green-50'
        }`}
      >
        ← Anterior
      </button>
      {renderPages()}
      <button
        onClick={goNext}
        disabled={currentPage === totalPages}
        className={`px-3 py-1 rounded-full text-sm font-semibold transition ${
          currentPage === totalPages
            ? 'bg-slate-200 text-slate-500 cursor-not-allowed'
            : 'bg-white text-green-700 border border-green-700 hover:bg-green-50'
        }`}
      >
        Siguiente →
      </button>
    </div>
  );
};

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

const inputClass =
  'w-full border-2 border-gray-200 rounded-lg px-4 py-3 text-sm bg-gray-50 transition-all duration-200 focus:border-green-500 focus:ring-4 focus:ring-green-100 focus:outline-none hover:border-green-300';

const ORDENAMIENTOS = [
  { key: 'recientes', label: 'Recientes', icon: HiOutlineClock, title: 'Más recientes primero' },
  { key: 'antiguos', label: 'Antiguos', icon: HiOutlineCalendarDays, title: 'Más antiguos primero' },
  { key: 'az', label: 'A-Z', icon: HiOutlineBarsArrowDown, title: 'Alfabético A-Z' },
  { key: 'za', label: 'Z-A', icon: HiOutlineBarsArrowUp, title: 'Alfabético Z-A' },
];

/* ---------- Componente principal ---------- */
export default function LocalidadAdmin() {
  // Confirmación con el estilo del sistema (reemplaza window.confirm)
  const [confirmar, dialogoConfirmacion] = useConfirm();
  const [registros, setRegistros] = useState([]);
  const [departamentos, setDepartamentos] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [feedback, setFeedback] = useState('');
  const [busqueda, setBusqueda] = useState('');
  const [filtroDepto, setFiltroDepto] = useState('');
  const [ordenamiento, setOrdenamiento] = useState('az');
  const [pagina, setPagina] = useState(1);
  const [deviceType, setDeviceType] = useState('desktop');

  const [modalAbierto, setModalAbierto] = useState(false);
  const [form, setForm] = useState(FORM_VACIO);
  const [errorForm, setErrorForm] = useState('');
  const [guardando, setGuardando] = useState(false);

  const itemsPorPagina =
    deviceType === 'mobile' ? 5 : deviceType === 'tablet' ? 8 : 12;

  /* ---------- Ajuste de deviceType por resize ---------- */
  useEffect(() => {
    const handleResize = () => {
      const width = window.innerWidth;
      if (width < 640) setDeviceType('mobile');
      else if (width < 1024) setDeviceType('tablet');
      else setDeviceType('desktop');
    };
    handleResize();
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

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
  }, [busqueda, filtroDepto, ordenamiento, itemsPorPagina]);

  /* ---------- Opciones de los selects ---------- */
  // Provincias que tienen departamentos (salen de la base)
  const provinciasOptions = useMemo(() => {
    const mapa = new Map();
    departamentos.forEach((d) => {
      if (d.id_provincia != null && !mapa.has(String(d.id_provincia))) {
        mapa.set(String(d.id_provincia), d.provincia);
      }
    });
    return [...mapa.entries()]
      .map(([value, label]) => ({ value, label }))
      .sort((a, b) => String(a.label).localeCompare(String(b.label)));
  }, [departamentos]);

  const filtroDeptoOptions = useMemo(
    () => [
      { value: '', label: 'Todos los departamentos' },
      ...departamentos.map((d) => ({
        value: String(d.id_departamento),
        label: `${d.departamento} — ${d.provincia}`,
      })),
    ],
    [departamentos],
  );

  // Departamentos de la provincia elegida en el formulario
  const departamentosFormOptions = useMemo(
    () =>
      departamentos
        .filter((d) => String(d.id_provincia) === String(form.id_provincia))
        .map((d) => ({
          value: String(d.id_departamento),
          label: d.departamento,
        })),
    [departamentos, form.id_provincia],
  );

  /* ---------- Filtro, orden y paginación local ---------- */
  const filtrados = useMemo(() => {
    const q = normalizar(busqueda);
    const resultado = registros.filter((r) => {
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

    switch (ordenamiento) {
      case 'recientes':
        resultado.sort((a, b) => (b.id || 0) - (a.id || 0));
        break;
      case 'antiguos':
        resultado.sort((a, b) => (a.id || 0) - (b.id || 0));
        break;
      case 'az':
        resultado.sort((a, b) => String(a.nombre || '').localeCompare(String(b.nombre || '')));
        break;
      case 'za':
        resultado.sort((a, b) => String(b.nombre || '').localeCompare(String(a.nombre || '')));
        break;
      default:
        break;
    }

    return resultado;
  }, [registros, busqueda, filtroDepto, ordenamiento]);

  const totalPaginas = Math.max(1, Math.ceil(filtrados.length / itemsPorPagina));
  const visibles = filtrados.slice(
    (pagina - 1) * itemsPorPagina,
    pagina * itemsPorPagina,
  );

  /* ---------- Alta / edición ---------- */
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
    if (!(await confirmar(`¿Eliminar la localidad "${r.nombre}"?`))) return;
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

  const hayFiltros = Boolean(busqueda.trim() || filtroDepto);
  const mensajeVacio = cargando
    ? 'Cargando...'
    : hayFiltros
    ? 'No se encontraron coincidencias'
    : 'Sin datos disponibles';

  /* ---------- Render ---------- */
  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100 px-4 sm:py-8 py-6">
      {dialogoConfirmacion}
      <div className="max-w-6xl mx-auto space-y-8">
        <h1 className="text-2xl md:text-3xl font-extrabold text-gray-800 text-center drop-shadow">
          <HiOutlineMapPin className="inline-block align-[-4px] mr-2 text-green-700" aria-hidden="true" />Administración de Localidades
        </h1>

        <AppNotification
          show={Boolean(feedback)}
          message={feedback}
          type={feedback.includes('✅') ? 'success' : 'error'}
          onClose={() => setFeedback('')}
          errorTitle="Atencion"
        />

        {/* Filtros */}
        <div className="bg-white rounded-xl shadow-xl border border-gray-100 p-4 sm:p-6 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 items-end">
            <div className="flex flex-col">
              <label className="mb-2 font-semibold text-gray-700 text-sm">
                Buscar
              </label>
              <input
                type="text"
                value={busqueda}
                onChange={(e) => setBusqueda(e.target.value)}
                placeholder="Localidad, departamento, provincia o municipio..."
                className={inputClass}
              />
            </div>

            <SelectField
              label="Departamento"
              value={filtroDeptoOptions.find((o) => o.value === String(filtroDepto)) ?? null}
              onChange={(sel) => setFiltroDepto(sel?.value || '')}
              options={filtroDeptoOptions}
              placeholder="Todos los departamentos"
              maxMenuHeight={
                deviceType === 'mobile' ? 150 : deviceType === 'tablet' ? 180 : 200
              }
            />

            <div className="flex items-end sm:col-span-2 lg:col-span-1">
              <button
                onClick={abrirAlta}
                className="w-full px-4 py-3 rounded-lg font-semibold transition shadow bg-green-600 text-white hover:bg-green-700"
              >
                <HiOutlinePlus className="inline-block align-[-3px] mr-1.5" aria-hidden="true" />Agregar Localidad
              </button>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <p className="text-xs text-gray-500">
              {hayFiltros
                ? `Resultados encontrados: ${filtrados.length}`
                : `Total de localidades: ${registros.length}`}
            </p>

            {/* Selector de ordenamiento */}
            <div className="flex gap-2 flex-wrap">
              {ORDENAMIENTOS.map((o) => (
                <button
                  key={o.key}
                  onClick={() => setOrdenamiento(o.key)}
                  className={`px-3 py-2 rounded-lg text-sm font-semibold transition ${
                    ordenamiento === o.key
                      ? 'bg-green-600 text-white shadow-lg'
                      : 'bg-gray-100 text-gray-700 hover:bg-gray-200 border border-gray-300'
                  }`}
                  title={o.title}
                >
                  {o.icon && <o.icon className="inline-block align-[-3px] mr-1.5" aria-hidden="true" />}{o.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Listado */}
        {deviceType === 'mobile' ? (
          <div className="space-y-4">
            {visibles.length === 0 ? (
              <p className="text-center text-gray-500 py-6">{mensajeVacio}</p>
            ) : (
              visibles.map((r) => (
                <div
                  key={r.id}
                  className="bg-white p-4 rounded-xl shadow border border-gray-200"
                >
                  <div className="flex justify-between items-start">
                    <div className="flex-1 space-y-1 text-sm text-gray-700">
                      <p className="font-semibold text-gray-800">{r.nombre}</p>
                      <p>
                        {r.departamento} — {r.provincia}
                      </p>
                      {r.municipio && (
                        <p>
                          <span className="font-medium">Municipio:</span> {r.municipio}
                        </p>
                      )}
                      {r.cp && (
                        <p>
                          <span className="font-medium">CP:</span> {r.cp}
                        </p>
                      )}
                    </div>
                    <div className="flex gap-2 ml-2">
                      <button
                        onClick={() => abrirEdicion(r)}
                        className="px-3 py-1.5 rounded-md text-sm font-medium transition bg-amber-50 hover:bg-amber-100 text-amber-700"
                      >
                        <HiOutlinePencilSquare size={16} title="Editar" />
                      </button>
                      <button
                        onClick={() => eliminar(r)}
                        className="px-3 py-1.5 rounded-md text-sm font-medium transition bg-red-50 hover:bg-red-100 text-red-700"
                      >
                        <HiOutlineTrash size={16} title="Eliminar" />
                      </button>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        ) : (
          <div className="overflow-x-auto rounded-xl ring-1 ring-gray-200 shadow-xl">
            <table className="min-w-full text-sm text-gray-700">
              <thead className="bg-green-700 text-white text-[13px] font-semibold">
                <tr>
                  <th className="px-4 py-3 text-left font-semibold">Provincia</th>
                  <th className="px-4 py-3 text-left font-semibold">Departamento</th>
                  <th className="px-4 py-3 text-left font-semibold">Localidad</th>
                  <th className="px-4 py-3 text-left font-semibold">Municipio</th>
                  <th className="px-4 py-3 text-left font-semibold">CP</th>
                  <th className="px-4 py-3 text-center font-semibold">Acciones</th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {visibles.length === 0 ? (
                  <tr>
                    <td colSpan="6" className="text-center text-gray-500 py-6">
                      {mensajeVacio}
                    </td>
                  </tr>
                ) : (
                  visibles.map((r) => (
                    <tr key={r.id} className="hover:bg-gray-50 transition">
                      <td className="px-4 py-3">{r.provincia}</td>
                      <td className="px-4 py-3">{r.departamento}</td>
                      <td className="px-4 py-3 font-medium text-gray-800">{r.nombre}</td>
                      <td className="px-4 py-3">{r.municipio || '—'}</td>
                      <td className="px-4 py-3">{r.cp || '—'}</td>
                      <td className="px-4 py-3 text-center">
                        <div className="flex justify-center gap-2">
                          <button
                            onClick={() => abrirEdicion(r)}
                            className="whitespace-nowrap px-3 py-1.5 rounded-md text-sm font-medium transition bg-amber-50 hover:bg-amber-100 text-amber-700"
                          >
                            <HiOutlinePencilSquare className="inline-block align-[-3px] mr-1.5" aria-hidden="true" />Editar
                          </button>
                          <button
                            onClick={() => eliminar(r)}
                            className="whitespace-nowrap px-3 py-1.5 rounded-md text-sm font-medium transition bg-red-50 hover:bg-red-100 text-red-700"
                          >
                            <HiOutlineTrash className="inline-block align-[-3px] mr-1.5" aria-hidden="true" />Eliminar
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}

        {/* Paginación */}
        {totalPaginas > 1 && (
          <Paginacion
            currentPage={pagina}
            totalPages={totalPaginas}
            onPageChange={setPagina}
          />
        )}
      </div>

      {/* Modal alta / edición */}
      {modalAbierto && (
        <Modal
          title={form.id ? 'Editar Localidad' : 'Nueva Localidad'}
          onClose={cerrarModal}
        >
          <form onSubmit={guardar} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <SelectField
                label="Provincia *"
                value={provinciasOptions.find((o) => o.value === String(form.id_provincia)) ?? null}
                // Cambiar de provincia limpia el departamento (son dependientes)
                onChange={(sel) =>
                  setForm((prev) => ({
                    ...prev,
                    id_provincia: sel?.value || '',
                    id_departamento: '',
                  }))
                }
                options={provinciasOptions}
                placeholder="Seleccione..."
              />

              <SelectField
                label="Departamento *"
                value={
                  departamentosFormOptions.find(
                    (o) => o.value === String(form.id_departamento),
                  ) ?? null
                }
                onChange={(sel) =>
                  setForm((prev) => ({ ...prev, id_departamento: sel?.value || '' }))
                }
                options={departamentosFormOptions}
                placeholder={form.id_provincia ? 'Seleccione...' : 'Primero elija una provincia'}
                isDisabled={!form.id_provincia}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="flex flex-col">
                <label className="mb-2 font-semibold text-gray-700 text-sm">
                  Localidad *
                </label>
                <input
                  name="nombre"
                  value={form.nombre}
                  onChange={handleChange}
                  placeholder="Ej. Goya"
                  className={inputClass}
                />
              </div>

              <div className="flex flex-col">
                <label className="mb-2 font-semibold text-gray-700 text-sm">
                  Municipio (opcional)
                </label>
                <input
                  name="municipio"
                  value={form.municipio}
                  onChange={handleChange}
                  className={inputClass}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="flex flex-col">
                <label className="mb-2 font-semibold text-gray-700 text-sm">CP</label>
                <input
                  name="cp"
                  value={form.cp}
                  onChange={handleChange}
                  className={inputClass}
                />
              </div>
              <div className="flex flex-col">
                <label className="mb-2 font-semibold text-gray-700 text-sm">Latitud</label>
                <input
                  name="latitud"
                  type="number"
                  step="any"
                  value={form.latitud}
                  onChange={handleChange}
                  className={inputClass}
                />
              </div>
              <div className="flex flex-col">
                <label className="mb-2 font-semibold text-gray-700 text-sm">Longitud</label>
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

            {errorForm && <div className="text-sm text-red-600">{errorForm}</div>}

            <div className="flex justify-end gap-3">
              <button
                type="button"
                onClick={cerrarModal}
                disabled={guardando}
                className="px-4 py-2 border rounded"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={guardando}
                className="px-4 py-2 bg-green-600 text-white rounded hover:bg-green-700 disabled:opacity-60"
              >
                {guardando ? 'Guardando...' : form.id ? 'Guardar cambios' : 'Agregar'}
              </button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
