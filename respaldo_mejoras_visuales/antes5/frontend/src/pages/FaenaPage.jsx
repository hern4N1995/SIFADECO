import React, { useEffect, useRef, useState } from 'react';
import Select from 'react-select';
import { esAdmin } from '../utils/roles';
import { Link } from 'react-router-dom';
import api from '../services/api';
import { isPlainLeftClick, esClicDeFila } from '../utils/navigation';
import FloatingHorizontalScrollbar from '../components/FloatingHorizontalScrollbar';
import ModalAccessible from '../components/ModalAccessible';
import InformeTropa from './InformeTropa';
import PageTitle from '../components/PageTitle';
import { HiOutlineClipboardDocumentList, HiOutlineExclamationTriangle, HiOutlineClipboardDocumentCheck } from 'react-icons/hi2';
import TableSkeleton from '../components/TableSkeleton';

const useMediaQuery = (query) => {
  const [matches, setMatches] = useState(
    typeof window !== 'undefined' ? window.matchMedia(query).matches : false
  );
  useEffect(() => {
    const media = window.matchMedia(query);
    const listener = () => setMatches(media.matches);
    media.addEventListener?.('change', listener);
    return () => media.removeEventListener?.('change', listener);
  }, [query]);
  return matches;
};

function SelectField({
  label,
  value,
  onChange,
  options = [],
  placeholder = '',
  isDisabled = false,
  className = '',
  maxMenuHeight = 200,
}) {
  const [isFocusing, setIsFocusing] = useState(false);

  const customStyles = {
    control: (base, state) => ({
      ...base,
      height: '48px',
      minHeight: '48px',
      paddingLeft: '16px',
      paddingRight: '16px',
      backgroundColor: isDisabled ? '#f3f4f6' : '#f9fafb',
      border: '2px solid #e5e7eb',
      borderRadius: '0.5rem',
      boxShadow: isFocusing && !isDisabled
        ? '0 0 0 1px #000'
        : state.isFocused && !isDisabled
          ? '0 0 0 4px #d1fae5'
          : 'none',
      transition: 'all 100ms ease',
      cursor: isDisabled ? 'not-allowed' : 'pointer',
      opacity: isDisabled ? 0.7 : 1,
      '&:hover': {
        borderColor: isDisabled ? '#e5e7eb' : '#6ee7b7',
      },
      '&:focus-within': {
        borderColor: isDisabled ? '#e5e7eb' : '#22c55e',
      },
    }),
    valueContainer: (base) => ({
      ...base,
      padding: '0 0 0 2px',
      height: '48px',
      display: 'flex',
      alignItems: 'center',
    }),
    input: (base) => ({
      ...base,
      margin: 0,
      padding: 0,
      fontSize: '14px',
      fontFamily: 'inherit',
      color: '#111827',
    }),
    singleValue: (base) => ({
      ...base,
      fontSize: '14px',
      color: '#111827',
      margin: 0,
      top: 'initial',
      transform: 'none',
    }),
    placeholder: (base) => ({
      ...base,
      fontSize: '14px',
      color: '#6b7280',
      margin: 0,
    }),
    indicatorsContainer: (base) => ({
      ...base,
      height: '48px',
    }),
    menu: (base) => ({
      ...base,
      borderRadius: '0.5rem',
      boxShadow: '0 10px 15px -3px rgba(0,0,0,0.1)',
    }),
    option: (base, { isFocused }) => ({
      ...base,
      fontSize: '14px',
      padding: '10px 16px',
      backgroundColor: isFocused ? '#d1fae5' : '#fff',
      color: isFocused ? '#065f46' : '#111827',
    }),
  };

  return (
    <div className={label ? 'flex flex-col' : ''}>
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
        menuPortalTarget={
          typeof document !== 'undefined' ? document.body : undefined
        }
        menuPosition="fixed"
      />
    </div>
  );
}

const FaenaPage = () => {
  const [tropas, setTropas] = useState([]);
  const [filtroBusqueda, setFiltroBusqueda] = useState('');
  const [filterDesde, setFilterDesde] = useState('');
  const [filterHasta, setFilterHasta] = useState('');
  const [sortField, setSortField] = useState('fecha'); // 'fecha' | 'n_tropa'
  const [sortOrder, setSortOrder] = useState('desc'); // 'asc' | 'desc'
  const [totalFaenar, setTotalFaenar] = useState(0);
  const [loading, setLoading] = useState(true);
  const [redirigiendoId, setRedirigiendoId] = useState(null);
  // Resumen de tropa (se abre con clic en la fila / tarjeta)
  const [tropaResumenId, setTropaResumenId] = useState(null);
  const abrirResumen = (e, t) => {
    if (t?.id_tropa && esClicDeFila(e)) setTropaResumenId(t.id_tropa);
  };
  const [currentPage, setCurrentPage] = useState(1);
  const [rol, setRol] = useState(null);
  const [plantaDelUsuario, setPlantaDelUsuario] = useState(null);
  const tableScrollRef = useRef(null);

  const isMobile = useMediaQuery('(max-width: 767px)');
  const isTablet = useMediaQuery('(min-width: 768px) and (max-width: 1023px)');
  const rowsPerPageOptions = [
    { value: 4, label: '4' },
    { value: 7, label: '7' },
    { value: 10, label: '10' },
    { value: 20, label: '20' },
  ];
  const [rowsPerPage, setRowsPerPage] = useState(20);

  // Helper para obtener fecha de hoy en formato YYYY-MM-DD
  const getTodayDateString = () => {
    const today = new Date();
    const y = today.getFullYear();
    const m = String(today.getMonth() + 1).padStart(2, '0');
    const d = String(today.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  };

  // Validación de fecha: Verifica que sea formato YYYY-MM-DD válido con año >= 1000
  // Evita bloquear mientras se escribe el año (ej: "0002", "0020", "0202")
  const isValidDateString = (dateStr) => {
    if (!dateStr || dateStr.length !== 10) return false;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return false;
    const [y, m, d] = dateStr.split('-').map(x => Number(x));
    // ⚠️ CRÍTICO: Año debe ser >= 1000 (rechaza años como 0002, 0020, 0202)
    if (y < 1000 || y > 9999) return false;
    if (m < 1 || m > 12) return false;
    if (d < 1 || d > 31) return false;
    return true;
  };

  // Validación de rango: Hasta no debe ser anterior a Desde
  // Solo validar cuando ambas fechas son válidas y están completas
  const isRangeInvalid = 
    isValidDateString(filterDesde) && 
    isValidDateString(filterHasta) && 
    filterDesde > filterHasta;

  // Normaliza datos básicos de la tropa (lo mínimo)
  const normalizeBasic = (r) => {
    let planta = null;
    if (r.planta)
      planta =
        typeof r.planta === 'object' ? r.planta : { nombre: String(r.planta) };
    else if (r.planta_nombre) planta = { nombre: r.planta_nombre };
    else if (r.planta_id) planta = { id: r.planta_id, nombre: null };

    return {
      id_tropa: r.id_tropa ?? r.id ?? null,
      n_tropa: r.n_tropa || r.nTropa || r.nro_tropa || r.nro || '',
      fecha: r.fecha || r.fecha_ingreso || r.created_at || null,
      dte_dtu: r.dte_dtu || r.dte || r.dtu || null,
      guia_policial: r.guia_policial || r.guia || null,
      productor: r.productor || r.productor_nombre || r.razon_social || null,
      departamento: r.departamento || r.nombre_departamento || null,
      localidad: r.localidad || null,
      titular_faena: r.titular || r.titular_faena || null,
      especie: r.especie ?? null, // se intentará completar con detalle
      total_a_faenar:
        r.total_a_faenar != null ? Number(r.total_a_faenar) : null, // se completará con detalle si no viene
      id_faena: r.id_faena ?? r.idFaena ?? null,
      planta,
      __raw: r,
    };
  };

  // Pide lista de tropas filtrada por planta del usuario (ruta protegida)
  // Esta lógica ahora está en el useEffect de abajo con proper cleanup

  useEffect(() => {
    // Obtener rol y planta del usuario desde localStorage
    try {
      const userData = JSON.parse(localStorage.getItem('user'));
      if (userData) {
        const userRol = userData.rol || userData.id_rol;
        setRol(parseInt(userRol));
        
        // Usar id_planta del usuario (viene del backend)
        if (parseInt(userRol) !== 1) {
          setPlantaDelUsuario(userData.id_planta);
        }
      }
    } catch (err) {
      console.error('[FaenaPage] Error al obtener usuario:', err);
      setRol(1); // Default a admin para mostrar datos
    }
  }, []);

  useEffect(() => {
    if (rol === null) return;

    // Usar AbortController para cancelar peticiones si el componente se desmonta
    const controller = new AbortController();
    let isMounted = true;

    const fetchTropasPorPlantaWithCleanup = async () => {
      if (!isMounted) return;

      setLoading(true);
      try {
        // Si es admin, obtener todas las tropas; si no, filtradas por su planta
        const endpoint = esAdmin(rol) ? '/tropas' : '/tropas/por-planta';
        console.log('[FaenaPage] Usando endpoint:', endpoint, 'Rol:', rol);

        const res = await api.get(endpoint, { signal: controller.signal });
        
        if (!isMounted) return;

        const data = Array.isArray(res.data)
          ? res.data
          : Array.isArray(res.data?.data)
          ? res.data.data
          : [];
        const basics = data.map(normalizeBasic);

        // Usar batching para obtener detalles: máximo 10 peticiones paralelas
        const batchSize = 10;
        const detalleMap = new Map();

        for (let i = 0; i < basics.length; i += batchSize) {
          if (!isMounted) return;

          const batch = basics.slice(i, i + batchSize);
          const batchNum = Math.floor(i / batchSize) + 1;
          const totalBatches = Math.ceil(basics.length / batchSize);
          
          console.log(`[FaenaPage] Batch ${batchNum}/${totalBatches} (${batch.length} tropas)`);
          
          const batchPromises = batch.map((t) =>
            api
              .get(`/tropas/${t.id_tropa}/detalle-agrupado`, { signal: controller.signal })
              .then((r) => ({ status: 'fulfilled', id: t.id_tropa, data: r.data }))
              .catch((err) => {
                console.warn(`[FaenaPage] getDetalleAgrupado failed for tropa ${t.id_tropa}`);
                return { status: 'rejected', id: t.id_tropa, error: err };
              })
          );

          const detalles = await Promise.allSettled(batchPromises);

          // Procesar resultados
          for (const p of detalles) {
            if (p.status === 'fulfilled' && p.value?.status === 'fulfilled' && p.value?.data) {
              detalleMap.set(p.value.id, p.value.data);
            }
          }

          // Delay pequeño entre batches (50ms) para no sobrecargar servidor
          if (i + batchSize < basics.length) {
            await new Promise((resolve) => setTimeout(resolve, 50));
          }
        }

        if (!isMounted) return;

        // Consolidar: combinar info de tropa + detalle
        const consolidated = basics.map((t) => {
          const det = detalleMap.get(t.id_tropa) ?? null;
          if (!det) return t;

          let categorias = [];
          if (Array.isArray(det.categorias)) categorias = det.categorias;
          else if (Array.isArray(det)) categorias = det;
          else if (Array.isArray(det.data)) categorias = det.data;

          let especie = t.especie;
          if (!especie && categorias.length > 0) {
            const first = categorias.find(
              (c) =>
                c.especie ||
                c.nombre_especie ||
                c.nombre_categoria ||
                c.especie_nombre
            );
            especie =
              first?.especie ??
              first?.nombre_especie ??
              first?.especie_nombre ??
              null;
          }

          // Calcular total: suma de remanentes (lo que falta faenar)
          const total = categorias.reduce(
            (sum, c) => sum + (Number(c.remanente ?? c.cantidad ?? 0) || 0),
            0
          );

          return {
            ...t,
            especie: especie || 'Especie',
            total_a_faenar: total != null ? Number(total) : t.total_a_faenar,
          };
        });

        // Filtrar según criterio: si total_a_faenar existe, mostrar >0
        const disponibles = consolidated.filter(
          (t) =>
            t.id_tropa != null &&
            (t.total_a_faenar == null ? true : t.total_a_faenar > 0)
        );

        // Ordenar por fecha desc
        const ordenadas = disponibles.slice().sort((a, b) => {
          const da = a.fecha ? new Date(a.fecha) : new Date(0);
          const db = b.fecha ? new Date(b.fecha) : new Date(0);
          const dateCompare = db - da;
          if (dateCompare !== 0) return dateCompare;
          return (b.id_tropa || 0) - (a.id_tropa || 0);
        });

        const totalGeneral = ordenadas.reduce(
          (acc, t) =>
            acc +
            (Number.isFinite(Number(t.total_a_faenar))
              ? Number(t.total_a_faenar)
              : 0),
          0
        );

        if (isMounted) {
          setTropas(ordenadas);
          setTotalFaenar(totalGeneral);
          setLoading(false);
        }
      } catch (err) {
        // Ignorar AbortError
        if (err.name === 'AbortError') {
          console.log('[FaenaPage] Petición cancelada (componente desmontado)');
          return;
        }

        console.error('Error al cargar tropas:', err);
        if (isMounted) {
          setTropas([]);
          setTotalFaenar(0);
          setLoading(false);
        }
      }
    };

    fetchTropasPorPlantaWithCleanup();

    // Cleanup: cancelar peticiones si el componente se desmonta
    return () => {
      isMounted = false;
      controller.abort();
    };
  }, [rol, plantaDelUsuario]);

  const faenarPath = (t) =>
    t.id_faena ? `/faena/${t.id_faena}` : `/faena/nueva/${t.id_tropa}`;

  // Solo marcamos "Redirigiendo..." si la navegación ocurre en esta pestaña
  const handleFaenarClick = (e, t) => {
    if (isPlainLeftClick(e)) setRedirigiendoId(t.id_tropa);
  };

  const formatDate = (f) => {
    if (!f) return '—';
    try {
      // Evitar problemas de zona horaria
      if (typeof f === 'string' && /^\d{4}-\d{2}-\d{2}/.test(f)) {
        const [year, month, day] = f.split('T')[0].split('-');
        const date = new Date(parseInt(year), parseInt(month) - 1, parseInt(day));
        return date.toLocaleDateString('es-AR');
      }
      return new Date(f).toLocaleDateString('es-AR');
    } catch (e) {
      return '—';
    }
  };

  const parseDateString = (v) => {
    if (!v) return null;
    try {
      let dateStr = String(v).trim();
      
      // Si viene en formato ISO con T (ej: "2026-09-09T00:00:00Z")
      // CRÍTICO: Extraer SOLO YYYY-MM-DD sin crear Date object que interprete como UTC
      if (dateStr.includes('T')) {
        dateStr = dateStr.split('T')[0];  // "2026-09-09T00:00:00Z" → "2026-09-09"
      }
      
      // Si es formato YYYY-MM-DD puro, crear fecha local sin hora
      if (/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
        const [y, m, d] = dateStr.split('-').map((x) => Number(x));
        return new Date(y, m - 1, d);
      }
      
      // Fallback para otros formatos
      const d = new Date(v);
      return isNaN(d.getTime()) ? null : d;
    } catch (e) {
      return null;
    }
  };

  const dateOnly = (d) => {
    if (!d) return null;
    return new Date(d.getFullYear(), d.getMonth(), d.getDate());
  };

  const esTropaVencida = (t) => {
    if (!t.fecha) return false;
    const fechaTropa = new Date(t.fecha);
    const hoy = new Date();
    const diferenciaDias = (hoy - fechaTropa) / (1000 * 60 * 60 * 24);
    return (
      diferenciaDias > 2 &&
      (t.total_a_faenar == null ? false : t.total_a_faenar > 0)
    );
  };

  const plantaLabel = (t) => {
    if (!t) return '—';
    if (t.planta && typeof t.planta === 'object') {
      return t.planta.nombre ?? (t.planta.id ? `Planta #${t.planta.id}` : '—');
    }
    return t.planta_nombre ?? t.planta ?? '—';
  };

  const normalizeText = (value) =>
    String(value ?? '')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '');

  const tropasFiltradas = tropas.filter((t) => {
    const query = normalizeText(filtroBusqueda.trim());
    if (!query) return true;

    const searchable = normalizeText(
      [t.n_tropa, t.dte_dtu, t.productor, t.departamento, t.localidad, t.especie].join(' ')
    );
    return searchable.includes(query);
  });

  // Aplicar filtro por rango de fechas (usar solo la parte fecha, inclusivo)
  const tropasFiltradasPorFecha = tropasFiltradas.filter((t) => {
    if (!filterDesde && !filterHasta) return true;
    const tDateRaw = parseDateString(t.fecha);
    if (!tDateRaw) return false;
    const tDate = dateOnly(tDateRaw).getTime();

    const desdeRaw = filterDesde ? parseDateString(filterDesde) : null;
    const hastaRaw = filterHasta ? parseDateString(filterHasta) : null;
    const desdeMs = desdeRaw ? dateOnly(desdeRaw).getTime() : null;
    const hastaMs = hastaRaw ? dateOnly(hastaRaw).getTime() : null;

    // Semántica estándar: `Desde` >= (lower), `Hasta` <= (upper).
    // Si ambos presentes, tomar rango inclusivo entre ambas fechas.
    let low = null;
    let high = null;
    if (filterDesde && !filterHasta) {
      low = desdeMs; // fechas >= Desde
    } else if (!filterDesde && filterHasta) {
      high = hastaMs; // fechas <= Hasta
    } else if (filterDesde && filterHasta) {
      low = Math.min(desdeMs, hastaMs);
      high = Math.max(desdeMs, hastaMs);
    }

    if (low != null && tDate < low) return false;
    if (high != null && tDate > high) return false;
    return true;
  });

  // Total a faenar de lo que queda después de aplicar búsqueda y fechas
  const totalFaenarFiltrado = tropasFiltradasPorFecha.reduce(
    (acc, t) =>
      acc + (Number.isFinite(Number(t.total_a_faenar)) ? Number(t.total_a_faenar) : 0),
    0
  );
  const hayFiltros = tropasFiltradasPorFecha.length !== tropas.length;

  // Aplicar ordenamiento
  const tropasOrdenadas = tropasFiltradasPorFecha.slice().sort((a, b) => {
    const dir = sortOrder === 'asc' ? 1 : -1;
    if (sortField === 'n_tropa') {
      const na = Number(a.n_tropa) || 0;
      const nb = Number(b.n_tropa) || 0;
      return dir * (na - nb);
    }
    // por fecha (por defecto)
    const da = parseDateString(a.fecha) || new Date(0);
    const db = parseDateString(b.fecha) || new Date(0);
    return dir * (da - db);
  });

  useEffect(() => {
    setCurrentPage(1);
  }, [filtroBusqueda, rowsPerPage, filterDesde, filterHasta, sortField, sortOrder]);

  const TropaCard = ({ t }) => (
    <div
      onClick={(e) => abrirResumen(e, t)}
      className={`rounded-xl shadow border mb-3 cursor-pointer ${
        esTropaVencida(t)
          ? 'bg-red-300 border-red-400 border-l-4 border-l-red-500'
          : 'bg-white border-slate-200'
      }`}
      style={{ width: '100%', maxWidth: '100%', boxSizing: 'border-box', padding: '16px' }}
    >
      <div className="flex justify-between items-start mb-2">
        <span className="text-xs text-slate-500">{formatDate(t.fecha)}</span>
        <span className="text-sm font-semibold text-green-800">
          Tropa #{t.n_tropa}
        </span>
      </div>
      <div className="text-sm text-slate-700 space-y-1">
        <p>
          <strong>DTE/DTU:</strong> {t.dte_dtu || '—'}
        </p>
        <p>
          <strong>Planta:</strong> {plantaLabel(t)}
        </p>
        <p>
          <strong>Productor:</strong> {t.productor || '—'}
        </p>
        <p>
          <strong>Departamento:</strong> {t.departamento || '—'}
        </p>
        {t.localidad && (
          <p>
            <strong>Localidad:</strong> {t.localidad}
          </p>
        )}
        <p>
          <strong>Titular Faena:</strong> {t.titular_faena || '—'}
        </p>
        <p>
          <strong>Especie:</strong> {t.especie || '—'}
        </p>
        <p>
          <strong>Total a faenar:</strong> {t.total_a_faenar ?? '—'}
        </p>
      </div>
      <div className="mt-4 flex justify-end">
        <Link
          to={faenarPath(t)}
          onClick={(e) => handleFaenarClick(e, t)}
          aria-disabled={redirigiendoId === t.id_tropa}
          className={`inline-block px-3 py-1.5 rounded-md text-sm font-medium transition whitespace-nowrap ${
            redirigiendoId === t.id_tropa
              ? 'bg-green-50 text-green-400 cursor-not-allowed pointer-events-none'
              : 'bg-green-50 text-green-700 hover:bg-green-100'
          }`}
        >
          <HiOutlineClipboardDocumentCheck className="inline-block align-[-3px] mr-1" aria-hidden="true" />{redirigiendoId === t.id_tropa ? 'Redirigiendo...' : 'Faenar'}
        </Link>
      </div>
    </div>
  );

  const totalPages = Math.max(1, Math.ceil(tropasOrdenadas.length / rowsPerPage));
  const paginatedTropas = tropasOrdenadas.slice(
    (currentPage - 1) * rowsPerPage,
    currentPage * rowsPerPage
  );

  return (
    <div className="w-full min-h-screen bg-gradient-to-br from-gray-50 to-gray-100 px-3 py-6 sm:px-4 sm:py-8 lg:px-6 overflow-x-hidden box-border">
      <header className="mb-4">
        <PageTitle icon={HiOutlineClipboardDocumentList} subtitle="Tropas con animales pendientes de faena">
          Tropas a Faenar
        </PageTitle>

        <div className="bg-white rounded-xl border border-gray-100 p-3 sm:p-4 mb-4">
          <div className="flex flex-col sm:flex-row gap-2 items-start sm:items-end justify-between flex-wrap">
            {/* Filtros lado izquierdo */}
            <div className="flex flex-col sm:flex-row gap-2 items-start sm:items-end flex-wrap w-full sm:w-auto">
              {/* Fechas */}
              <div className="flex gap-2 w-full sm:w-auto flex-wrap sm:flex-nowrap">
                {/* Desde */}
                <div className="w-full sm:w-40">
                  <div className="flex items-center justify-between mb-1">
                    <label className="block text-xs sm:text-sm font-semibold text-gray-600">
                      Desde
                    </label>
                    {filterDesde && (
                      <button
                        type="button"
                        onClick={() => setFilterDesde('')}
                        className="text-xs sm:text-sm text-blue-500 hover:text-blue-700 hover:underline transition"
                        title="Limpiar fecha desde"
                      >
                        Limpiar
                      </button>
                    )}
                  </div>
                  <input
                    type="date"
                    lang="es-ES"
                    value={filterDesde}
                    onChange={(e) => setFilterDesde(e.target.value)}
                    max={getTodayDateString()}
                    className="w-full sm:w-40 border-2 border-gray-200 rounded-lg px-4 py-3 text-sm transition-all duration-200 focus:border-green-500 focus:ring-4 focus:ring-green-100 focus:outline-none hover:border-green-300 bg-gray-50"
                  />
                </div>

                {/* Hasta */}
                <div className="w-full sm:w-40">
                  <div className="flex items-center justify-between mb-1">
                    <label className="block text-xs sm:text-sm font-semibold text-gray-600">
                      Hasta
                    </label>
                    {filterHasta && (
                      <button
                        type="button"
                        onClick={() => setFilterHasta('')}
                        className="text-xs sm:text-sm text-blue-500 hover:text-blue-700 hover:underline transition"
                        title="Limpiar fecha hasta"
                      >
                        Limpiar
                      </button>
                    )}
                  </div>
                  <input
                    type="date"
                    lang="es-ES"
                    value={filterHasta}
                    onChange={(e) => setFilterHasta(e.target.value)}
                    disabled={isRangeInvalid}
                    max={getTodayDateString()}
                    className={`w-full sm:w-40 border-2 rounded-lg px-4 py-3 text-sm transition-all duration-200 focus:outline-none ${
                      isRangeInvalid
                        ? 'border-red-400 bg-red-50 opacity-60 cursor-not-allowed'
                        : 'border-gray-200 bg-gray-50 focus:border-green-500 focus:ring-4 focus:ring-green-100 hover:border-green-300'
                    }`}
                  />
                  {isRangeInvalid && (
                    <p className="text-red-600 text-xs mt-1 font-medium">
                      <HiOutlineExclamationTriangle className="inline-block align-[-3px] mr-1" aria-hidden="true" />"Hasta" no puede ser anterior a "Desde"
                    </p>
                  )}
                </div>
              </div>

              {/* Búsqueda y Ordenamiento */}
              <div className="flex flex-col sm:flex-row gap-2 w-full sm:w-auto items-start sm:items-end">
                {/* Búsqueda */}
                <div className="w-full sm:w-64">
                  <label className="block text-xs sm:text-sm font-semibold text-gray-600 mb-1">
                    Buscar por tropa / DTE / productor
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      type="search"
                      placeholder="Ej: 123 / Pérez"
                      value={filtroBusqueda}
                      onChange={(e) => setFiltroBusqueda(e.target.value)}
                      className="flex-1 border-2 border-gray-200 rounded-lg px-4 py-3 text-sm transition-all duration-200 focus:border-green-500 focus:ring-4 focus:ring-green-100 focus:outline-none hover:border-green-300 bg-gray-50"
                    />
                    {filtroBusqueda && (
                      <button
                        type="button"
                        onClick={() => setFiltroBusqueda('')}
                        className="px-3 py-2 bg-gray-100 text-gray-700 rounded text-sm hover:bg-gray-200 transition"
                        title="Limpiar búsqueda"
                      >
                        Limpiar
                      </button>
                    )}
                  </div>
                </div>

                <div className="flex gap-2 items-end w-full sm:w-auto">
                  <div className="flex-1 sm:flex-none sm:w-30">
                    <label className="block text-xs sm:text-sm font-semibold text-gray-600 mb-1">
                      Ordenar por
                    </label>
                    <SelectField
                      value={sortField ? { value: sortField, label: sortField === 'fecha' ? 'Fecha' : 'N° Tropa' } : null}
                      onChange={(sel) => setSortField(sel?.value || 'fecha')}
                      options={[
                        { value: 'fecha', label: 'Fecha' },
                        { value: 'n_tropa', label: 'N° Tropa' },
                      ]}
                      placeholder="Ordenar por"
                      maxMenuHeight={120}
                    />
                  </div>
                  <div className="flex-1 sm:flex-none sm:w-25">
                    <label className="block text-xs sm:text-sm font-semibold text-gray-600 mb-1">
                      Orden
                    </label>
                    <SelectField
                      value={sortOrder ? { value: sortOrder, label: sortOrder === 'desc' ? 'Desc' : 'Asc' } : null}
                      onChange={(sel) => setSortOrder(sel?.value || 'desc')}
                      options={[
                        { value: 'desc', label: 'Desc' },
                        { value: 'asc', label: 'Asc' },
                      ]}
                      placeholder="Orden"
                      maxMenuHeight={120}
                    />
                  </div>
                  <div className="flex-1 sm:flex-none sm:w-25">
                    <label className="block text-xs sm:text-sm font-semibold text-gray-600 mb-1">
                      Cant. filas
                    </label>
                    <SelectField
                      value={rowsPerPageOptions.find((o) => o.value === rowsPerPage) || null}
                      options={rowsPerPageOptions}
                      onChange={(sel) => {
                        setRowsPerPage(Number(sel?.value ?? rowsPerPage));
                        setCurrentPage(1);
                      }}
                      placeholder="Cant. filas"
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Resumen lado derecho */}
            <div className="text-right">
              <p className="text-sm font-semibold text-green-700">
                {hayFiltros ? 'Total a faenar (filtrado):' : 'Total general a faenar:'}{' '}
                <span className="text-green-900">{totalFaenarFiltrado}</span>
              </p>
              <p className="text-xs text-slate-500 mt-1">
                Registros visibles: {tropasOrdenadas.length}
                {hayFiltros && ` · Total general: ${totalFaenar}`}
              </p>
            </div>
          </div>
        </div>
      </header>

      {loading ? (
        <TableSkeleton rows={8} columns={10} label="Cargando tropas a faenar..." />
      ) : tropasFiltradas.length === 0 ? (
        <div className="text-center text-slate-500 mt-10">
          <p className="text-lg">No hay tropas disponibles para faenar.</p>
        </div>
      ) : isMobile ? (
        <div className="w-full px-3 sm:px-4" style={{ boxSizing: 'border-box' }}>
          {paginatedTropas.map((t) => (
            <TropaCard
              key={t.id_tropa ?? `${t.n_tropa}-${Math.random()}`}
              t={t}
            />
          ))}
        </div>
      ) : (
        <div className="flex justify-center px-2 sm:px-4 w-full box-border">
          <div ref={tableScrollRef} className="floating-horizontal-scroll-container w-full overflow-x-auto rounded-xl shadow-xl ring-1 ring-slate-200 bg-white">
            <table className="w-full table-auto text-sm text-center text-slate-700">
              <thead className="bg-green-700 text-white text-[13px] font-semibold">
                <tr>
                  <th className="px-3 py-2">Fecha</th>
                  <th className="px-3 py-2">DTE/DTU</th>
                  <th className="px-3 py-2">Planta</th>
                  <th className="px-3 py-2">Nº Tropa</th>
                  <th className="px-3 py-2">Productor</th>
                  <th className="px-3 py-2">Depto. / Localidad</th>
                  <th className="px-3 py-2">Titular Faena</th>
                  <th className="px-3 py-2">Especie</th>
                  <th className="px-3 py-2">Total a faenar</th>
                  <th className="px-3 py-2">Acciones</th>
                </tr>
              </thead>
              <tbody>
                {paginatedTropas.map((t) => (
                  <tr
                    key={t.id_tropa ?? `${t.n_tropa}-${Math.random()}`}
                    onClick={(e) => abrirResumen(e, t)}
                    className={`border-b last:border-b-0 transition-colors cursor-pointer ${
                      esTropaVencida(t)
                        ? 'bg-red-300 hover:bg-red-400 border-l-4 border-l-red-500'
                        : 'bg-white hover:bg-green-50'
                    }`}
                  >
                    <td className="px-3 py-2 font-medium">
                      {formatDate(t.fecha)}
                    </td>
                    <td className="px-3 py-2">{t.dte_dtu || '—'}</td>
                    <td className="px-3 py-2">{plantaLabel(t)}</td>
                    <td className="px-3 py-2 font-semibold text-green-800">
                      {t.n_tropa || '—'}
                    </td>
                    <td className="px-3 py-2">{t.productor || '—'}</td>
                    {/* Departamento y, debajo, la localidad (opcional) para no sumar otra columna */}
                    <td className="px-3 py-2">
                      <div>{t.departamento || '—'}</div>
                      {t.localidad && (
                        <div className="text-xs opacity-75">{t.localidad}</div>
                      )}
                    </td>
                    <td className="px-3 py-2">{t.titular_faena || '—'}</td>
                    <td className="px-3 py-2">{t.especie || '—'}</td>
                    <td className="px-3 py-2 font-semibold">
                      {t.total_a_faenar ?? '—'}
                    </td>
                    <td className="px-3 py-2">
                      <Link
                        to={faenarPath(t)}
                        onClick={(e) => handleFaenarClick(e, t)}
                        aria-disabled={redirigiendoId === t.id_tropa}
                        className={`inline-block px-3 py-1.5 rounded-md text-sm font-medium transition whitespace-nowrap ${
                          redirigiendoId === t.id_tropa
                            ? 'bg-green-50 text-green-400 cursor-not-allowed pointer-events-none'
                            : 'bg-green-50 text-green-700 hover:bg-green-100'
                        }`}
                      >
                        <HiOutlineClipboardDocumentCheck className="inline-block align-[-3px] mr-1" aria-hidden="true" />{redirigiendoId === t.id_tropa
                          ? 'Redir...'
                          : 'Faenar'}
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <FloatingHorizontalScrollbar scrollContainerRef={tableScrollRef} />
        </div>
      )}

      {tropasFiltradas.length > rowsPerPage && (
        <div className="mt-4 flex justify-center items-center gap-2 flex-wrap">
          <button
            onClick={() => setCurrentPage((p) => Math.max(p - 1, 1))}
            disabled={currentPage === 1}
            className={`px-2 py-1 rounded-full text-xs font-semibold transition ${
              currentPage === 1
                ? 'bg-slate-200 text-slate-500 cursor-not-allowed'
                : 'bg-white text-green-700 border border-green-700 hover:bg-green-50'
            }`}
          >
            ← Anterior
          </button>
          {(() => {
            const paginasAMostrar = new Set();
            paginasAMostrar.add(1);
            if (totalPages > 1) paginasAMostrar.add(totalPages);
            if (currentPage > 1) paginasAMostrar.add(currentPage - 1);
            paginasAMostrar.add(currentPage);
            if (currentPage < totalPages) paginasAMostrar.add(currentPage + 1);
            const paginas = Array.from(paginasAMostrar).sort((a, b) => a - b);
            const items = [];
            paginas.forEach((page, idx) => {
              if (idx > 0 && paginas[idx - 1] + 1 < page) {
                items.push(<span key={`ellipsis-${idx}`} className="text-slate-500 text-xs">…</span>);
              }
              items.push(
                <button
                  key={page}
                  onClick={() => setCurrentPage(page)}
                  className={`px-2 py-1 rounded-full text-xs font-semibold transition ${
                    currentPage === page
                      ? 'bg-green-700 text-white shadow'
                      : 'bg-white text-green-700 border border-green-700 hover:bg-green-50'
                  }`}
                >
                  {page}
                </button>
              );
            });
            return items;
          })()}
          <button
            onClick={() => setCurrentPage((p) => Math.min(p + 1, totalPages))}
            disabled={currentPage === totalPages}
            className={`px-2 py-1 rounded-full text-xs font-semibold transition ${
              currentPage === totalPages
                ? 'bg-slate-200 text-slate-500 cursor-not-allowed'
                : 'bg-white text-green-700 border border-green-700 hover:bg-green-50'
            }`}
          >
            Siguiente →
          </button>
        </div>
      )}

      {tropaResumenId && (
        <ModalAccessible onClose={() => setTropaResumenId(null)}>
          <section className="mx-auto w-full max-w-5xl bg-white rounded-xl shadow-xl ring-1 ring-slate-200">
            <header className="flex items-center justify-between gap-4 px-4 sm:px-6 py-3 border-b border-slate-200">
              <h2 className="text-base sm:text-lg font-bold text-slate-800">
                Resumen de tropa
              </h2>
              <button
                type="button"
                onClick={() => setTropaResumenId(null)}
                className="rounded-md px-3 py-2 text-slate-600 hover:bg-slate-100"
                aria-label="Cerrar resumen"
              >
                Cerrar
              </button>
            </header>
            <InformeTropa tropaId={tropaResumenId} embedded />
          </section>
        </ModalAccessible>
      )}
    </div>
  );
};

export default FaenaPage;
