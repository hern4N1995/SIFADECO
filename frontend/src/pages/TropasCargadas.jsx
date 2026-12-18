// TropasCargadas.jsx — Paginación replicada desde FaenaPage (primeras 3 páginas, “…” y última)
// Mantiene filtros, tabla/cards y SelectField con apariencia consistente

import { useEffect, useState, useRef, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { esAdmin } from '../utils/roles';
import Select from 'react-select';
import FiltroPlanta from '../components/FiltroPlanta';
import api from '../services/api.js';
import AppNotification from 'src/components/AppNotification';
import { formatDateFromDB } from '../utils/dateFormatter';
import { isPlainLeftClick, esClicDeFila } from '../utils/navigation';
import InformeTropa from './InformeTropa';
import ModalAccessible from '../components/ModalAccessible';
import FloatingHorizontalScrollbar from '../components/FloatingHorizontalScrollbar';
import PageTitle from '../components/PageTitle';
import { HiOutlineQueueList, HiOutlinePencilSquare, HiOutlineDocumentText, HiOutlineTrash, HiOutlineExclamationTriangle, HiOutlineUser, HiOutlineBuildingOffice2, HiOutlineHashtag, HiOutlineUserGroup, HiOutlineInbox } from 'react-icons/hi2';
import TableSkeleton from '../components/TableSkeleton';
import { HiOutlineClock } from 'react-icons/hi2';
const INPUT_BASE_CLASS =
  'w-full border-2 border-gray-200 rounded-lg px-4 py-3 text-sm transition-all duration-200 ' +
  'focus:border-green-500 focus:ring-4 focus:ring-green-100 focus:outline-none hover:border-green-300 bg-gray-50';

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

export default function TropasCargadas() {
  const tableScrollRef = useRef(null);
  const [allTropas, setAllTropas] = useState([]);
  const [tropas, setTropas] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [query, setQuery] = useState('');
  const [pageSize, setPageSize] = useState(7);
  const [usuario, setUsuario] = useState(null);
  const [rol, setRol] = useState(null);
  const [plantaDelUsuario, setPlantaDelUsuario] = useState(null);
  const [plantas, setPlantas] = useState([]);
  const [selectedPlanta, setSelectedPlanta] = useState(null);

  const [currentPage, setCurrentPage] = useState(1);
  
  // Estado para modal de eliminación
  // Aviso flotante (mismo estilo que el resto del sistema); se cierra solo
  const [aviso, setAviso] = useState({ show: false, type: 'success', text: '' });
  const mostrarAviso = (type, text) => {
    setAviso({ show: true, type, text });
    setTimeout(() => setAviso({ show: false, type: 'success', text: '' }), 4000);
  };
  const [modalEliminar, setModalEliminar] = useState(null);
  const [tropaResumenId, setTropaResumenId] = useState(null);
  const [motivoEliminacion, setMotivoEliminacion] = useState('');

  const debounceRef = useRef(null);

  // Obtener rol y planta del usuario desde localStorage
  useEffect(() => {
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
      console.error('[TropasCargadas] Error al obtener usuario:', err);
      setRol(1); // Default a admin para mostrar datos
    }
  }, []);

  // Cargar plantas disponibles
  useEffect(() => {
    const fetchPlantas = async () => {
      try {
        const res = await api.get('/plantas');
        const data = res.data;
        setPlantas(Array.isArray(data) ? data : []);
      } catch (err) {
        console.error('[TropasCargadas] Error al obtener plantas:', err);
        setPlantas([]);
      }
    };
    fetchPlantas();
  }, []);


  const pageSizeOptions = useMemo(
    () => [
      { value: 4, label: '4' },
      { value: 7, label: '7' },
      { value: 10, label: '10' },
      { value: 20, label: '20' },
    ],
    []
  );
  const selectedPageSizeOption =
    pageSizeOptions.find((o) => o.value === pageSize) || null;

  useEffect(() => {
    let canceled = false;
    setLoading(true);

    api
      .get('/tropas')
      .then((resT) => {
        if (canceled) return;
        let arr = Array.isArray(resT.data) ? resT.data : [];
        
        // Filtrar por planta del usuario (si no es admin)
        if (!esAdmin(rol) && plantaDelUsuario) {
          console.log('[TropasCargadas] Filtrando por planta del usuario:', plantaDelUsuario);
          arr = arr.filter((t) => {
            const tPlanta =
              t?.id_planta ??
              t?.planta_id ??
              t?.planta?.id_planta ??
              t?.planta?.id ??
              null;
            if (tPlanta == null) return false;
            return String(tPlanta) === String(plantaDelUsuario);
          });
          console.log('[TropasCargadas] Después de filtrar:', arr.length, 'tropas');
        } else if (esAdmin(rol)) {
          console.log('[TropasCargadas] Admin - mostrando todas las tropas');
        }

        const ordenadas = arr
          .sort((a, b) => {
            const dateCompare = new Date(b.fecha_ingreso) - new Date(a.fecha_ingreso);
            if (dateCompare !== 0) return dateCompare;
            return (b.id_tropa || 0) - (a.id_tropa || 0);
          })
          .map((t) => ({
            id_tropa: t.id_tropa ?? t.id ?? null,
            ...t,
          }));

        if (ordenadas.length > 0) {
          console.debug('TropasCargadas: ejemplo tropa normalizada ->', ordenadas[0]);
        }

        setAllTropas(ordenadas);
      })
      .catch((err) => {
        console.error('[TropasCargadas] Error al obtener tropas:', err);
        if (!canceled) setError('Error al obtener tropas');
      })
      .finally(() => {
        if (!canceled) setLoading(false);
      });

    return () => {
      canceled = true;
    };
  }, [rol, plantaDelUsuario]);

  const formatDateDisplay = (dateString) => {
    if (!dateString) return '—';
    try {
      const date = new Date(dateString);
      const day = String(date.getDate()).padStart(2, '0');
      const month = String(date.getMonth() + 1).padStart(2, '0');
      const year = date.getFullYear();
      return `${day}-${month}-${year}`;
    } catch (e) {
      return '—';
    }
  };

  const getDateOnly = (dateObj) => {
    const year = dateObj.getFullYear();
    const month = String(dateObj.getMonth() + 1).padStart(2, '0');
    const day = String(dateObj.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  };

  const applyFilters = () => {
    const term = String(query || '')
      .trim()
      .toLowerCase();
    const isNum = /^\d+$/.test(term);
    let filtered = allTropas.slice();

    // Filtrar por planta solo si NO es admin
    if (!esAdmin(rol) && plantaDelUsuario != null) {
      console.log('[TropasCargadas] Filtrando por planta del usuario:', plantaDelUsuario, 'Rol:', rol);
      filtered = filtered.filter((t) => {
        const tPlanta =
          t.id_planta ??
          t.planta_id ??
          (t.planta && (t.planta.id_planta ?? t.planta.id)) ??
          null;
        if (tPlanta == null) return false;
        return String(tPlanta) === String(plantaDelUsuario);
      });
    } else if (esAdmin(rol)) {
      console.log('[TropasCargadas] Admin - mostrando todas las tropas');
    }

    // Filtrado por rango de fechas (convencional):
    // - `startDate` = desde = límite inferior (>=)
    // - `endDate` = hasta = límite superior (<=)
    // Si el usuario ingresa las fechas invertidas, las normalizamos (auto-swap)
    if (startDate || endDate) {
      // Helper: parse input (YYYY-MM-DD or full datetime) to ms at local midnight
      const parseDateToMs = (input) => {
        if (!input) return null;
        const s = String(input).trim();
        const m = s.match(/^\d{4}-\d{2}-\d{2}/);
        if (m) {
          const [y, mo, d] = m[0].split('-');
          return new Date(parseInt(y), parseInt(mo) - 1, parseInt(d)).getTime();
        }
        const dObj = new Date(s);
        if (isNaN(dObj.getTime())) return null;
        return new Date(dObj.getFullYear(), dObj.getMonth(), dObj.getDate()).getTime();
      };

      const sdMs = parseDateToMs(startDate);
      const edMs = parseDateToMs(endDate);

      // Semántica requerida por el usuario:
      // - Si sólo se proporciona `startDate` (Desde): incluir fechas <= startDate
      // - Si sólo se proporciona `endDate` (Hasta): incluir fechas >= endDate
      // - Si ambas están presentes: incluir el rango inclusivo entre ambas fechas
      let low = null;
      let high = null;

      if (startDate && !endDate) {
        // Desde = límite superior
        low = null;
        high = sdMs;
      } else if (!startDate && endDate) {
        // Hasta = límite inferior
        low = edMs;
        high = null;
      } else if (sdMs != null && edMs != null) {
        // Ambas presentes: rango inclusivo entre min y max
        low = Math.min(sdMs, edMs);
        high = Math.max(sdMs, edMs);
      }

      filtered = filtered.filter((t) => {
        if (!t.fecha_ingreso) return false;
        const tropaDate = parseDateToMs(t.fecha_ingreso);
        if (tropaDate == null) return false;
        if (low != null && tropaDate < low) return false;
        if (high != null && tropaDate > high) return false;
        return true;
      });
    }

    // Filtrar por planta seleccionada en el filtro
    if (selectedPlanta && selectedPlanta.value) {
      filtered = filtered.filter((t) => {
        const tPlanta =
          t.id_planta ??
          t.planta_id ??
          (t.planta && (t.planta.id_planta ?? t.planta.id)) ??
          null;
        return String(tPlanta) === String(selectedPlanta.value);
      });
    }

    if (term) {
      filtered = filtered.filter((t) => {
        // Los DTE/DTU también son numéricos: un número busca por Nº de tropa o por DTE/DTU
        if (t.dte_dtu && String(t.dte_dtu).toLowerCase().includes(term))
          return true;
        if (isNum) return t.n_tropa != null && String(t.n_tropa).startsWith(term);
        const prod = (t.productor_nombre || t.productor || '')
          .toString()
          .toLowerCase();
        return prod.includes(term);
      });
    }

    const ordenadas = filtered.sort((a, b) => {
      const dateCompare = new Date(b.fecha_ingreso) - new Date(a.fecha_ingreso);
      if (dateCompare !== 0) return dateCompare;
      return (b.id_tropa || 0) - (a.id_tropa || 0);
    });
    setTropas(ordenadas);
    setCurrentPage(1);
  };

  const plantaLabel = (t) => {
    if (!t) return '—';
    if (t.planta && typeof t.planta === 'object') {
      return t.planta.nombre ?? (t.planta.id ? `Planta #${t.planta.id}` : '—');
    }
    return t.planta_nombre ?? t.planta ?? '—';
  };

  // Solicitar eliminación de tropa (rol 1 o 3)
  const handleSolicitarEliminacion = async (tropaId) => {
    if (!tropaId) return;
    
    try {
      setModalEliminar({ ...modalEliminar, loading: true, error: null });
      
      const response = await api.post(`/tropas-eliminacion/${tropaId}/solicitar`, {
        motivo: motivoEliminacion,
      });
      
      // Actualizar la lista de tropas
      const updatedTropas = allTropas.map(t => 
        t.id_tropa === tropaId 
          ? { ...t, estado: 'pendiente_eliminacion' }
          : t
      );
      setAllTropas(updatedTropas);
      
      // Cerrar modal
      setModalEliminar(null);
      setMotivoEliminacion('');
      
      // Mostrar alerta de éxito
      mostrarAviso('success', 'Solicitud de eliminación enviada. La tropa aparecerá marcada en amarillo hasta que un administrador la confirme.');
    } catch (err) {
      console.error('[TropasCargadas] Error al solicitar eliminación:', err);
      setModalEliminar({ 
        ...modalEliminar, 
        loading: false, 
        error: err.response?.data?.error || 'Error al procesar la solicitud' 
      });
    }
  };

  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(applyFilters, 250);
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, [startDate, endDate, query, allTropas, rol, plantaDelUsuario, selectedPlanta]);

  const clearStartDate = () => startDate && setStartDate('');
  const clearEndDate = () => endDate && setEndDate('');
  const clearQuery = () => query && setQuery('');

  const rangeInvalid = useMemo(() => {
    // Las fechas se normalizan automáticamente en el filtrado; nunca mostramos
    // "Rango inválido" sólo por haber ingresado las fechas en orden invertido.
    return false;
  }, [startDate, endDate]);

  const totalPages = Math.max(1, Math.ceil(tropas.length / pageSize));
  useEffect(() => {
    if (currentPage > totalPages) setCurrentPage(totalPages);
  }, [currentPage, totalPages]);

  useEffect(() => {
    setCurrentPage(1);
  }, [pageSize, startDate, endDate, query, tropas.length]);

  const paginatedTropas = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return tropas.slice(start, start + pageSize);
  }, [tropas, currentPage, pageSize]);

  const RowActions = ({ tropa }) => {
    // Si no hay estado o es null, lo consideramos como 'activa'
    const estado = tropa.estado || 'activa';
    const canDelete = (esAdmin(rol) || rol === 2 || rol === 3) && estado === 'activa';
    const isPending = estado === 'pendiente_eliminacion';
    
    return (
      <div className="flex items-center justify-center gap-2">
        {isPending ? (
          <button
            disabled
            className="px-3 py-1.5 rounded-md text-sm transition bg-gray-100 text-gray-400 cursor-not-allowed"
          >
            <HiOutlinePencilSquare className="inline-block align-[-3px] mr-1" aria-hidden="true" />Modificar
          </button>
        ) : (
          <Link
            to={`/tropas-cargadas/modificar/${tropa.id_tropa}`}
            onClick={(e) => {
              if (isPlainLeftClick(e)) window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className="inline-block px-3 py-1.5 rounded-md text-sm transition bg-amber-50 hover:bg-amber-100 text-amber-700 font-medium"
          >
            <HiOutlinePencilSquare className="inline-block align-[-3px] mr-1" aria-hidden="true" />Modificar
          </Link>
        )}
        <button
          onClick={() => setTropaResumenId(tropa.id_tropa)}
          className="px-3 py-1.5 bg-blue-50 hover:bg-blue-100 text-blue-700 rounded-md text-sm font-medium transition"
        >
          <HiOutlineDocumentText className="inline-block align-[-3px] mr-1" aria-hidden="true" />Resumen
        </button>
        {canDelete && (
          <button
            onClick={() => setModalEliminar({ tropaId: tropa.id_tropa, loading: false, error: null })}
            className="px-3 py-1.5 bg-red-50 hover:bg-red-100 text-red-700 rounded-md text-sm"
            title="Solicitar eliminación de esta tropa"
          >
            <HiOutlineTrash className="inline-block align-[-3px] mr-1" aria-hidden="true" />Eliminar
          </button>
        )}
        {isPending && (
          <span className="px-2 py-1 bg-yellow-100 text-yellow-800 text-xs rounded font-semibold">
            <HiOutlineClock className="inline-block align-[-2px] mr-1" aria-hidden="true" />Pendiente
          </span>
        )}
      </div>
    );
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100 py-6 sm:py-8 px-3 sm:px-4 lg:px-6 box-border">
      <AppNotification
        show={aviso.show}
        message={aviso.text}
        type={aviso.type}
        onClose={() => setAviso({ show: false, type: 'success', text: '' })}
      />
      <div className="max-w-7xl mx-auto">
        <PageTitle
          icon={HiOutlineQueueList}
          subtitle="Consultá, modificá o solicitá la eliminación de las tropas registradas"
          className="mb-8"
        >
          Tropas Cargadas
        </PageTitle>

        {/* FILTROS */}
        <div className="flex flex-col sm:flex-row gap-4 items-start sm:items-end justify-between mb-6">
          <div className="flex gap-3 w-full sm:w-auto flex-wrap">
            <div className="w-full sm:w-auto">
              <div className="flex items-center justify-between mb-1">
                <label className="block text-xs sm:text-sm font-semibold text-gray-600">
                  Desde
                </label>
                {startDate && (
                  <button
                    type="button"
                    onClick={clearStartDate}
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
                placeholder="dd/mm/yyyy"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className={INPUT_BASE_CLASS}
              />
            </div>

            <div className="w-full sm:w-auto">
              <div className="flex items-center justify-between mb-1">
                <label className="block text-xs sm:text-sm font-semibold text-gray-600">
                  Hasta
                </label>
                {endDate && (
                  <button
                    type="button"
                    onClick={clearEndDate}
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
                placeholder="dd/mm/yyyy"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className={INPUT_BASE_CLASS}
              />
            </div>

            {/* Solo Admin / Superadmin */}
            <FiltroPlanta
              value={selectedPlanta?.value ?? ''}
              onChange={(id) => setSelectedPlanta(id ? { value: id } : null)}
            />

            {rangeInvalid && (
              <div className="text-xs sm:text-sm text-red-600 self-center">
                Rango inválido
              </div>
            )}
          </div>

          <div className="flex gap-3 w-full sm:w-1/2 items-end">
            <div className="flex-1 w-full">
              <label className="block text-xs sm:text-sm font-semibold text-gray-600 mb-1">
                Buscar por N° Tropa / DTE / productor
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="search"
                  placeholder="Ej: 123 / 2023-ABC / Pérez"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  className={`w-full sm:w-2/3 ${INPUT_BASE_CLASS}`}
                />
                {query && (
                  <button
                    type="button"
                    onClick={clearQuery}
                    className="px-3 py-2 bg-gray-100 text-gray-700 rounded text-sm hover:bg-gray-200 transition"
                    title="Limpiar búsqueda"
                  >
                    Limpiar
                  </button>
                )}
              </div>
            </div>

            <div className="w-32 sm:w-25">
              <label className="block text-xs sm:text-sm font-semibold text-gray-600 mb-1">
                Cant. filas
              </label>
              <SelectField
                value={selectedPageSizeOption}
                onChange={(sel) => {
                  const next = sel ? Number(sel.value) : pageSize;
                  setPageSize(next);
                }}
                options={pageSizeOptions}
                placeholder="Cant. filas"
                className=""
              />
            </div>
          </div>
        </div>

        {loading && <TableSkeleton rows={8} columns={8} label="Cargando tropas..." />}
        {error && <div className="text-center py-4 text-red-600">{error}</div>}

        {loading ? null : paginatedTropas.length === 0 && !error ? (
          <div className="text-center py-12">
            <div className="inline-flex items-center justify-center w-14 h-14 bg-gray-200 rounded-full mb-3">
              <HiOutlineInbox className="text-2xl text-gray-500" aria-hidden="true" />
            </div>
            <p className="text-gray-500 text-sm sm:text-lg">
              No hay tropas registradas para tu planta
            </p>
            <p className="text-gray-400 text-xs sm:text-sm mt-1">
              Ajustá los filtros para ampliar la búsqueda
            </p>
          </div>
        ) : (
          <>
            {/* Desktop: tabla */}
            <div className="hidden sm:block">
              <div ref={tableScrollRef} className="floating-horizontal-scroll-container bg-white rounded-xl shadow-lg border border-gray-100 overflow-x-auto">
                <table
                  style={{ minWidth: 0, width: '100%' }}
                  className="min-w-full text-xs sm:text-sm text-gray-700"
                >
                  <thead className="bg-green-700 text-white text-[11px] sm:text-[13px] font-semibold">
                    <tr>
                      <th className="px-2 sm:px-3 py-2 text-left">N° Tropa</th>
                      <th className="px-2 sm:px-3 py-2 text-left">Fecha</th>
                      {esAdmin(rol) && (
                        <th className="px-2 sm:px-3 py-2 text-left">Planta</th>
                      )}
                      <th className="px-2 sm:px-3 py-2 text-center">Cant. Tropa</th>
                      <th className="px-2 sm:px-3 py-2 text-left">Productor</th>
                      <th className="px-2 sm:px-3 py-2 text-left">Titular</th>
                      <th className="px-2 sm:px-3 py-2 text-left">DTE/DTU</th>
                      <th className="px-2 sm:px-3 py-2 text-center">
                        Acciones
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {paginatedTropas.map((tropa, i) => {
                      const isPending = tropa.estado === 'pendiente_eliminacion';
                      return (
                        <tr
                          key={tropa.id_tropa}
                          onClick={(e) => esClicDeFila(e) && setTropaResumenId(tropa.id_tropa)}
                          className={`transition cursor-pointer ${
                            isPending
                              ? 'bg-yellow-50 hover:bg-yellow-100 opacity-75'
                              : 'hover:bg-green-50'
                          }`}
                        >
                          <td className={`px-2 sm:px-3 py-2 font-semibold ${
                            isPending ? 'text-yellow-700 line-through' : 'text-green-700'
                          }`}>
                            {tropa.n_tropa}
                          </td>
                          <td className={`px-2 sm:px-3 py-2 ${isPending ? 'line-through text-yellow-700' : ''}`}>
                            {formatDateFromDB(tropa.fecha_ingreso)}
                          </td>
                          {esAdmin(rol) && (
                            <td className={`px-2 sm:px-3 py-2 ${isPending ? 'line-through text-yellow-700' : ''}`}>
                              {plantaLabel(tropa)}
                            </td>
                          )}
                          <td className={`px-2 sm:px-3 py-2 text-center tabular-nums ${isPending ? 'line-through text-yellow-700' : ''}`}>
                            {Number(tropa.cantidad_total) || 0}
                          </td>
                          <td className={`px-2 sm:px-3 py-2 max-w-xs ${isPending ? 'line-through text-yellow-700' : ''}`}>
                            <div className="line-clamp-2 break-words" title={tropa.productor_nombre || tropa.productor || ''}>
                              {tropa.productor_nombre || tropa.productor || '—'}
                            </div>
                          </td>
                          <td className={`px-2 sm:px-3 py-2 max-w-xs ${isPending ? 'line-through text-yellow-700' : ''}`}>
                            <div className="line-clamp-2 break-words" title={tropa.titular || ''}>
                              {tropa.titular || '—'}
                            </div>
                          </td>
                          <td className={`px-2 sm:px-3 py-2 text-[11px] sm:text-sm break-words ${isPending ? 'line-through text-yellow-700' : 'text-gray-700'}`}>
                            {tropa.dte_dtu || '—'}
                          </td>
                          <td className="px-2 sm:px-3 py-2 text-center">
                            <RowActions tropa={tropa} />
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              <FloatingHorizontalScrollbar scrollContainerRef={tableScrollRef} />
            </div>

            {/* Mobile: cards */}
            <div className="block sm:hidden">
              <div
                className="space-y-3 px-0"
                style={{ boxSizing: 'border-box', maxWidth: '100%' }}
              >
                {paginatedTropas.map((tropa) => (
                  <div
                    key={tropa.id_tropa}
                    onClick={(e) => esClicDeFila(e) && setTropaResumenId(tropa.id_tropa)}
                    className="group cursor-pointer bg-white rounded-lg shadow-md hover:shadow-lg transition-all duration-300 p-2 text-xs border border-gray-100 hover:border-green-200 max-w-full box-border"
                  >
                    <div className="flex justify-between items-start mb-2">
                      <div className="flex items-center space-x-1">
                        <span className="font-bold text-green-700 text-sm">
                          {tropa.n_tropa}
                        </span>
                        <span className="px-1.5 py-0.5 bg-green-100 text-green-800 text-[10px] font-medium rounded-full">
                          {formatDateFromDB(tropa.fecha_ingreso)}
                        </span>
                      </div>
                      <div className="w-2 h-2 bg-green-400 rounded-full transition-colors" />
                    </div>

                    <div className="space-y-1 mb-2">
                      <div className="flex items-start space-x-1">
                        <span className="text-gray-400 text-[11px] mt-0.5">
                          <HiOutlineUser size={13} aria-hidden="true" />
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="font-semibold text-gray-800 text-[11px] truncate">
                            Titular
                          </p>
                          <p className="text-gray-700 font-medium text-[11px] line-clamp-2 break-words">
                            {tropa.titular || '—'}
                          </p>
                        </div>
                      </div>

                      {esAdmin(rol) && (
                        <div className="flex items-start space-x-1">
                          <span className="text-gray-400 text-[11px] mt-0.5">
                            <HiOutlineBuildingOffice2 size={13} aria-hidden="true" />
                          </span>
                          <div className="min-w-0 flex-1">
                            <p className="font-semibold text-gray-800 text-[11px]">
                              Planta
                            </p>
                            <p className="text-gray-600 text-[11px] truncate">
                              {plantaLabel(tropa)}
                            </p>
                          </div>
                        </div>
                      )}

                      <div className="flex items-start space-x-1">
                        <span className="text-gray-400 text-[11px] mt-0.5">
                          <HiOutlineHashtag size={13} aria-hidden="true" />
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="font-semibold text-gray-800 text-[11px]">
                            Cantidad de tropa
                          </p>
                          <p className="text-gray-600 text-[11px] tabular-nums">
                            {Number(tropa.cantidad_total) || 0}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-start space-x-1">
                        <span className="text-gray-400 text-[11px] mt-0.5">
                          <HiOutlineUserGroup size={13} aria-hidden="true" />
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="font-semibold text-gray-800 text-[11px]">
                            Productor
                          </p>
                          <p className="text-gray-600 text-[11px] line-clamp-2 break-words">
                            {tropa.productor_nombre || tropa.productor || '—'}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-start space-x-1">
                        <span className="text-gray-400 text-[11px] mt-0.5">
                          <HiOutlineDocumentText size={13} aria-hidden="true" />
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="font-semibold text-gray-800 text-[11px]">
                            DTE/DTU
                          </p>
                          <p className="text-gray-600 text-[11px] truncate">
                            {tropa.dte_dtu || '—'}
                          </p>
                        </div>
                      </div>
                    </div>

                    <div className="pt-2 border-t border-gray-100">
                      <RowActions tropa={tropa} />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Paginación */}
            {tropas.length > pageSize && (
              <div className="mt-8 mb-6 flex justify-center items-center gap-2 flex-wrap">
                <button
                  onClick={() => setCurrentPage((p) => Math.max(p - 1, 1))}
                  disabled={currentPage === 1}
                  className={`px-3 py-1 rounded-full text-sm font-semibold transition ${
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
                      items.push(<span key={`ellipsis-${idx}`} className="text-slate-500 text-sm">…</span>);
                    }
                    items.push(
                      <button
                        key={page}
                        onClick={() => setCurrentPage(page)}
                        className={`px-3 py-1 rounded-full text-sm font-semibold transition ${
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
                  onClick={() =>
                    setCurrentPage((p) => Math.min(p + 1, totalPages))
                  }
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
            )}
          </>
        )}

        {/* Modal de eliminación */}
        {modalEliminar && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 px-4">
            <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto p-6">
              {modalEliminar.loading ? (
                <div className="flex justify-center items-center h-32">
                  <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-green-700" />
                </div>
              ) : (
                <>
                  <div className="flex justify-between items-start mb-4">
                    <h2 className="text-lg font-bold text-slate-800">
                      <HiOutlineExclamationTriangle className="inline-block align-[-3px] mr-1.5 text-red-600" aria-hidden="true" />Solicitar Eliminación de Tropa
                    </h2>
                    <button
                      onClick={() => {
                        setModalEliminar(null);
                        setMotivoEliminacion('');
                      }}
                      className="text-slate-400 hover:text-slate-700 text-2xl leading-none font-bold"
                      aria-label="Cerrar"
                    >
                      ×
                    </button>
                  </div>

                  <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4 mb-4">
                    <p className="text-sm text-yellow-800 font-medium mb-2">
                      <HiOutlineExclamationTriangle className="inline-block align-[-3px] mr-1 text-amber-600" aria-hidden="true" /><strong>Advertencia importante:</strong>
                    </p>
                    <ul className="text-xs text-yellow-700 space-y-1 list-disc list-inside">
                      <li>Esto solicitará la eliminación de <strong>TODA</strong> la tropa</li>
                      <li>Se eliminarán todas las faenas asociadas a esta tropa</li>
                      <li>Se eliminarán todos los decomisos de esas faenas</li>
                      <li>{esAdmin(rol) ? 'Otro administrador debe confirmar esta acción' : 'Un administrador debe confirmar esta acción'}</li>
                      <li>Mientras se procesa, la tropa aparecerá marcada en amarillo</li>
                    </ul>
                  </div>

                  <div className="mb-4">
                    <label className="block text-sm font-semibold text-slate-700 mb-2">
                      Motivo de la solicitud (opcional)
                    </label>
                    <textarea
                      value={motivoEliminacion}
                      onChange={(e) => setMotivoEliminacion(e.target.value)}
                      placeholder="Ej: Error en los datos, datos duplicados, etc."
                      className="w-full border-2 border-gray-200 rounded-lg px-3 py-2 text-sm focus:border-green-500 focus:ring-4 focus:ring-green-100 focus:outline-none"
                      rows={3}
                    />
                  </div>

                  {modalEliminar.error && (
                    <p className="text-sm text-red-600 mb-3 font-semibold">
                      {modalEliminar.error}
                    </p>
                  )}

                  <div className="flex justify-end gap-3">
                    <button
                      onClick={() => {
                        setModalEliminar(null);
                        setMotivoEliminacion('');
                      }}
                      className="px-5 py-2 rounded-lg bg-slate-200 text-slate-700 hover:bg-slate-300 font-semibold transition"
                    >
                      Cancelar
                    </button>
                    <button
                      onClick={() => handleSolicitarEliminacion(modalEliminar.tropaId)}
                      className="px-5 py-2 rounded-lg bg-red-500 text-white hover:bg-red-600 font-semibold transition"
                    >
                      Sí, Solicitar Eliminación
                    </button>
                  </div>
                </>
              )}
            </div>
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
    </div>
  );
}
