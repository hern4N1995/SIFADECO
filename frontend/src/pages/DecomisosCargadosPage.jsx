import React, { useEffect, useState } from 'react';
import { esAdmin } from '../utils/roles';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import Select from 'react-select';
import api from '../services/api';
import { useConfirm } from 'src/components/useConfirm';
import AppNotification from 'src/components/AppNotification';
import { formatDateForAPI, formatDateForInput as formatDateForInputUtil } from '../utils/dateFormatter';
import FloatingHorizontalScrollbar from '../components/FloatingHorizontalScrollbar';
import { esClicDeFila } from '../utils/navigation';
import PageTitle from '../components/PageTitle';
import { HiOutlineArchiveBox, HiOutlineExclamationTriangle, HiOutlinePlus, HiOutlineXMark, HiOutlineXCircle, HiOutlineInbox, HiOutlineClipboardDocumentList, HiOutlinePencilSquare, HiOutlineDocumentText } from 'react-icons/hi2';
import TableSkeleton from '../components/TableSkeleton';
import FiltroPlanta from '../components/FiltroPlanta';

const useMediaQuery = (query) => {
  const [matches, setMatches] = useState(window.matchMedia(query).matches);
  useEffect(() => {
    const media = window.matchMedia(query);
    const listener = () => setMatches(media.matches);
    media.addEventListener('change', listener);
    return () => media.removeEventListener('change', listener);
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
      paddingLeft: '8px',
      paddingRight: '4px',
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
      height: '44px',
      display: 'flex',
      flexWrap: 'nowrap',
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
      height: '44px',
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

const DecomisosCargadosPage = () => {
  // Confirmación con el estilo del sistema (reemplaza window.confirm)
  const [confirmar, dialogoConfirmacion] = useConfirm();
  const [decomisos, setDecomisos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [rol, setRol] = useState(null);
  const [plantaDelUsuario, setPlantaDelUsuario] = useState(null);
  const [expandedDecomiso, setExpandedDecomiso] = useState(null);
  const [filterDesde, setFilterDesde] = useState('');
  const [filterHasta, setFilterHasta] = useState('');
  const [filterQuery, setFilterQuery] = useState('');
  // Filtro de planta (solo visible para Admin / Superadmin); '' = todas. Lo aplica el servidor.
  const [filtroPlanta, setFiltroPlanta] = useState('');
  const [sortField, setSortField] = useState('fecha');
  const [sortOrder, setSortOrder] = useState('desc');
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [editingDecomiso, setEditingDecomiso] = useState(null);
  const [editErrors, setEditErrors] = useState([]);
  const [editSaving, setEditSaving] = useState(false);
  // Aviso flotante (mismo estilo que el resto del sistema); se cierra solo
  const [aviso, setAviso] = useState({ show: false, type: 'success', text: '' });
  const mostrarAviso = (type, text) => {
    setAviso({ show: true, type, text });
    setTimeout(() => setAviso({ show: false, type: 'success', text: '' }), 3500);
  };
  const [tiposParte, setTiposParte] = useState([]);
  const [partes, setPartes] = useState([]);
  const [afecciones, setAfecciones] = useState([]);

  const isMobile = useMediaQuery('(max-width: 1023px)');
  const rowsPerPage = isMobile ? 3 : 6;

  // Referencia al contenedor del modal para scroll automático
  const editModalContentRef = React.useRef(null);
  const tableScrollRef = React.useRef(null);

  // Scroll al top cuando aparezcan errores
  React.useEffect(() => {
    if (editErrors.length > 0 && editModalContentRef.current) {
      editModalContentRef.current.scrollTop = 0;
    }
  }, [editErrors]);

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
      console.error('[DecomisosCargadosPage] Error al obtener usuario:', err);
      setRol(1); // Default a admin para mostrar datos
    }
  }, []);

  // Cargar datos base para el modal de edición (tiposParte, partes, afecciones)
  useEffect(() => {
    const fetchDatosBase = async () => {
      try {
        const resBase = await api.get('/decomisos/datos-base');
        console.log('[DecomisosCargadosPage] Datos base cargados:', resBase.data);
        const base = resBase.data;
        setTiposParte(Array.isArray(base?.tiposParte) ? base.tiposParte : []);
        setPartes(Array.isArray(base?.partes) ? base.partes : []);
        setAfecciones(Array.isArray(base?.afecciones) ? base.afecciones : []);
      } catch (err) {
        console.error('[DecomisosCargadosPage] Error cargando datos base:', err.message);
      }
    };
    fetchDatosBase();
  }, []);

  useEffect(() => {
    const fetchDecomisos = async () => {
      try {
        console.log('[DecomisosCargadosPage] Cargando decomisos');
        const res = await api.get('/decomisos', {
          params: filtroPlanta ? { id_planta: filtroPlanta } : undefined,
        });
        console.log('[DecomisosCargadosPage] Respuesta completa:', res.data);

        let arr = [];
        if (Array.isArray(res.data)) {
          arr = res.data;
        } else if (res.data && typeof res.data === 'object') {
          if (Array.isArray(res.data.decomisos)) {
            arr = res.data.decomisos;
          } else if (Array.isArray(res.data.data)) {
            arr = res.data.data;
          } else if (Array.isArray(res.data.rows)) {
            arr = res.data.rows;
          }
        }

        console.log('[DecomisosCargadosPage] Array final:', arr.length, 'decomisos');

        // Agrupar detalles por id_decomiso (un decomiso puede tener múltiples detalles)
        const detallesMap = new Map();
        arr.forEach((row) => {
          // Preferir y propagar la `fecha_decomiso` si está presente en alguna fila
          if (!detallesMap.has(row.id_decomiso)) {
            detallesMap.set(row.id_decomiso, {
              id_decomiso: row.id_decomiso,
              id_faena: row.id_faena,
              fecha_faena: row.fecha_faena || row.fecha,
              // Priorizar fecha_decomiso, si no está usar row.fecha o row.fecha_faena como fallback
              fecha_decomiso: row.fecha_decomiso || row.fecha || row.fecha_faena,
              n_tropa: row.n_tropa,
              dte_dtu: row.dte_dtu,
              id_planta: row.id_planta,
              nombre_planta: row.nombre_planta,
              cantidad_tropa: row.cantidad_tropa,
              cantidad_faena: row.cantidad_faena,
              cantidad_decomisada: 0,
              detalles: [],
            });
          }

          const decomiso = detallesMap.get(row.id_decomiso);

          // Si alguna fila tiene `fecha_decomiso` y aún no la hemos registrado, guardarla
          if (!decomiso.fecha_decomiso && (row.fecha_decomiso || row.fecha || row.fecha_faena)) {
            decomiso.fecha_decomiso = row.fecha_decomiso || row.fecha || row.fecha_faena;
          }

          if (row.id_decomiso_detalle) {
            decomiso.detalles.push({
              id_decomiso_detalle: row.id_decomiso_detalle,
              id_parte_decomisada: row.id_parte_decomisada,
              id_afeccion: row.id_afeccion,
              cantidad: row.cantidad,
              peso_kg: row.peso_kg,
              animales_afectados: row.animales_afectados,
              destino_decomiso: row.destino_decomiso,
              observaciones: row.observaciones,
              nombre_tipo_parte: row.nombre_tipo_parte,
              nombre_parte: row.nombre_parte,
              afeccion: row.afeccion,
            });
            decomiso.cantidad_decomisada += row.animales_afectados ? Number(row.animales_afectados) : 0;
          }
        });

        // Convertir map a array
        const agrupados = Array.from(detallesMap.values());

        // Normalizar fecha_decomiso a fecha local (YYYY-MM-DD) y ms inicio de día
        agrupados.forEach((d) => {
          const parsed = parseDateString(d.fecha_decomiso || d.fecha || d.fecha_faena || '');
          if (parsed) {
            const y = parsed.getFullYear();
            const m = parsed.getMonth();
            const day = parsed.getDate();
            d.fecha_local = `${y}-${String(m + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
            d.fecha_local_ms = new Date(y, m, day).getTime();
          } else {
            d.fecha_local = null;
            d.fecha_local_ms = null;
          }
        });

        agrupados.sort((a, b) => {
          const fa = parseDateString(a.fecha_decomiso);
          const fb = parseDateString(b.fecha_decomiso);
          if (!fa && !fb) return 0;
          if (!fa) return 1;
          if (!fb) return -1;
          return fb - fa;
        });

        // Filtrar por planta del usuario (si no es admin)
        if (!esAdmin(rol) && plantaDelUsuario) {
          console.log('[DecomisosCargadosPage] Filtrando por planta del usuario:', plantaDelUsuario);
          const filtrados = agrupados.filter(
            (d) =>
              String(d.id_planta) === String(plantaDelUsuario)
          );
          console.log('[DecomisosCargadosPage] Después de filtrar:', filtrados.length, 'decomisos');
          setDecomisos(filtrados);
        } else if (esAdmin(rol)) {
          console.log('[DecomisosCargadosPage] Admin - mostrando todos los decomisos');
          setDecomisos(agrupados);
        } else {
          setDecomisos(agrupados);
        }
        setLoading(false);
      } catch (err) {
        console.error(
          '[DecomisosCargadosPage] Error al cargar decomisos:',
          err?.response?.data || err.message
        );
        setError('No se pudo cargar la lista de decomisos');
        setLoading(false);
      }
    };

    // Solo cargar cuando tengamos rol definido
    if (rol !== null) {
      fetchDecomisos();
    }
  }, [rol, plantaDelUsuario, filtroPlanta]);

  const formatFecha = (fecha) => {
    if (!fecha) return '—';
    try {
      // Si viene como string "YYYY-MM-DD", parsearlo directamente
      if (typeof fecha === 'string' && /^\d{4}-\d{2}-\d{2}/.test(fecha)) {
        const [year, month, day] = fecha.split('T')[0].split('-');
        const date = new Date(year, parseInt(month) - 1, day);
        return date.toLocaleDateString('es-AR', {
          day: '2-digit',
          month: '2-digit',
          year: 'numeric',
        });
      }
      const f = new Date(fecha);
      if (isNaN(f.getTime())) return '—';
      return f.toLocaleDateString('es-AR', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
      });
    } catch (e) {
      return '—';
    }
  };

  const parseDateString = (value) => {
    if (!value) return null;
    // If it's already a Date
    if (value instanceof Date) return value;
    // If it's a number (ms)
    if (typeof value === 'number') {
      const d = new Date(value);
      return Number.isNaN(d.getTime()) ? null : d;
    }
    // Handle plain YYYY-MM-DD as local date (avoid timezone shift)
    if (typeof value === 'string') {
      // If string starts with YYYY-MM-DD (optionally followed by time),
      // parse using local date to avoid timezone shifts from ISO timestamps.
      const match = /^\d{4}-\d{2}-\d{2}/.exec(value);
      if (match) {
        const datePart = match[0];
        const [y, m, d] = datePart.split('-').map((x) => Number(x));
        const dt = new Date(y, m - 1, d);
        return Number.isNaN(dt.getTime()) ? null : dt;
      }
      const parsed = new Date(value);
      return Number.isNaN(parsed.getTime()) ? null : parsed;
    }
    return null;
  };

  const dateToLocalDateOnlyMs = (date) => {
    if (!date) return null;
    const d = new Date(date);
    return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  };

  const endOfDayLocalMs = (date) => {
    if (!date) return null;
    const d = new Date(date);
    return new Date(d.getFullYear(), d.getMonth(), d.getDate(), 23, 59, 59, 999).getTime();
  };

  const isEditableDecomiso = (fecha) => {
    const date = parseDateString(fecha || '');
    if (!date) return false;
    const diffDays = (new Date() - date) / (1000 * 60 * 60 * 24);
    return diffDays <= 7;
  };

  // No hacemos swap de inputs. En lugar de cambiar los valores del usuario,
  // durante el filtrado aplicamos el rango inclusivo usando min/max entre ambas fechas.
  // Mantener una función vacía por compatibilidad con posibles referencias anteriores.
  const handleMaybeSwapFilterDates = () => {};

  const handleOpenEdit = (d) => {
    const fechaValue = d.fecha_decomiso || d.fecha;
    if (!isEditableDecomiso(fechaValue)) return;
    const fechaInput = (() => {
      const parsed = parseDateString(fechaValue);
      return parsed ? parsed.toISOString().split('T')[0] : '';
    })();

    setEditingDecomiso({
      ...d,
      fecha_decomiso: fechaInput,
      detalles: (d.detalles || []).map((det) => ({
        ...det,
        cantidad: det.cantidad != null ? String(det.cantidad) : '',
        animales_afectados:
          det.animales_afectados != null ? String(det.animales_afectados) : '',
        peso_kg: det.peso_kg != null ? String(det.peso_kg) : '',
        destino_decomiso: det.destino_decomiso || '',
        observaciones: det.observaciones || '',
      })),
    });
    setEditErrors([]);
    setEditModalOpen(true);
  };

  const updateEditingDetalle = (index, field, value) => {
    setEditingDecomiso((prev) => {
      if (!prev) return prev;
      const detalles = [...(prev.detalles || [])];
      detalles[index] = { ...detalles[index], [field]: value };
      return { ...prev, detalles };
    });
  };

  const addNewEditingDetalle = () => {
    setEditingDecomiso((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        detalles: [
          ...(prev.detalles || []),
          {
            id_tipo_parte_deco: '',
            id_parte_decomisada: '',
            id_afeccion: '',
            cantidad: '',
            animales_afectados: '',
            peso_kg: '',
            destino_decomiso: '',
            observaciones: '',
            isNewDetail: true,
          },
        ],
      };
    });
  };

  const removeEditingDetalle = (index) => {
    setEditingDecomiso((prev) => {
      if (!prev) return prev;
      const detalles = [...(prev.detalles || [])];
      // Marcar como eliminado en lugar de remover del array
      detalles[index] = { ...detalles[index], isDeleted: true };
      return {
        ...prev,
        detalles,
      };
    });
  };

  // Llegada desde "Agregar partes a este decomiso" (Resumen / Registrar Decomisos):
  // abre directamente el editor de ese decomiso con sus datos ya cargados
  const location = useLocation();
  const navigate = useNavigate();
  const editarDecomisoId = location.state?.editarDecomiso;
  useEffect(() => {
    if (!editarDecomisoId || loading) return;
    // Limpiar el state para que al recargar la página no se vuelva a abrir
    navigate(location.pathname, { replace: true, state: null });
    const objetivo = decomisos.find((d) => String(d.id_decomiso) === String(editarDecomisoId));
    if (!objetivo) {
      mostrarAviso('error', `No se encontró el decomiso #${editarDecomisoId} en el listado.`);
      return;
    }
    if (!isEditableDecomiso(objetivo.fecha_decomiso || objetivo.fecha)) {
      mostrarAviso('error', `El decomiso #${editarDecomisoId} ya no se puede editar (pasaron más de 7 días).`);
      return;
    }
    handleOpenEdit(objetivo);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editarDecomisoId, loading, decomisos]);

  const closeEditModal = () => {
    setEditModalOpen(false);
    setEditingDecomiso(null);
    setEditErrors([]);
    setEditSaving(false);
  };

  function plantaLabel(d) {
    if (!d) return '—';
    if (d.nombre_planta) return d.nombre_planta;
    if (d.planta && typeof d.planta === 'object') {
      return d.planta.nombre ?? (d.planta.id ? `Planta #${d.planta.id}` : '—');
    }
    if (d.planta_nombre) return d.planta_nombre;
    if (d.planta) return d.planta;
    return '—';
  }

  const visibleDecomisos = React.useMemo(() => {
    const desdeDate = parseDateString(filterDesde);
    const hastaDate = parseDateString(filterHasta);

    // Aplicar filtros de fecha, nro tropa, planta y DTE
    return decomisos
      .filter((d) => {
        // Fecha: comparar usando la fecha local normalizada (ms) y hacer Hasta inclusivo
        if (desdeDate || hastaDate) {
          const fechaOnly = d.fecha_local_ms || null;
          if (fechaOnly === null) return false;

          const hoy = new Date();
          const hoyMs = dateToLocalDateOnlyMs(hoy);

          // Semántica estándar de rango de fechas:
          // - `Desde` actúa como límite inferior (>=). Muestra fechas posteriores o iguales a `Desde`.
          // - `Hasta` actúa como límite superior (<=). Muestra fechas anteriores o iguales a `Hasta`.
          // - Si solo hay `Desde` -> filtrar fechas >= Desde (inclusive).
          // - Si solo hay `Hasta` -> filtrar fechas <= Hasta (inclusive).
          // - Si hay ambos -> aplicar rango inclusivo entre las dos fechas (min..max).

          const desdeStartMs = desdeDate ? dateToLocalDateOnlyMs(desdeDate) : null;
          const desdeEndMs = desdeDate ? endOfDayLocalMs(desdeDate) : null;
          const hastaStartMs = hastaDate ? dateToLocalDateOnlyMs(hastaDate) : null;
          const hastaEndMs = hastaDate ? endOfDayLocalMs(hastaDate) : null;

          let low = null;
          let high = null;

          if (desdeDate && !hastaDate) {
            // Solo `Desde`: fechas >= Desde
            low = desdeStartMs;
            high = null;
          } else if (!desdeDate && hastaDate) {
            // Solo `Hasta`: fechas <= Hasta
            high = hastaEndMs;
            low = null;
          } else if (desdeDate && hastaDate) {
            // Ambos: rango entre las dos fechas (min..max)
            const minDateMs = Math.min(desdeStartMs, hastaStartMs);
            const maxDate = new Date(Math.max(desdeStartMs, hastaStartMs));
            // maxDate is in start-of-day ms; make it end of day for inclusive comparison
            const maxEndMs = endOfDayLocalMs(maxDate);
            low = minDateMs;
            high = maxEndMs;
          }

          if (low != null && fechaOnly < low) return false;
          if (high != null && fechaOnly > high) return false;
        }

        // Búsqueda combinada por N° tropa, Planta o DTE/DTU
        if (filterQuery && String(filterQuery).trim()) {
          const needle = String(filterQuery).trim().toLowerCase();
          const tropaStr = String(d.n_tropa || '').toLowerCase();
          const plantaStr = String(plantaLabel(d) || '').toLowerCase();
          const dteStr = String(d.dte_dtu || '').toLowerCase();

          const matchTropa = tropaStr.startsWith(needle);
          const matchPlanta = plantaStr.startsWith(needle);
          const matchDte = dteStr.startsWith(needle);

          if (!matchTropa && !matchPlanta && !matchDte) return false;
        }

        return true;
      })
      .sort((a, b) => {
        if (sortField === 'n_tropa') {
          const na = Number(a.n_tropa) || 0;
          const nb = Number(b.n_tropa) || 0;
          return sortOrder === 'asc' ? na - nb : nb - na;
        }

        // sortField === 'fecha'
        const fa = parseDateString(a.fecha_decomiso);
        const fb = parseDateString(b.fecha_decomiso);
        if (fa && fb) return sortOrder === 'asc' ? fa - fb : fb - fa;
        if (fa && !fb) return sortOrder === 'asc' ? -1 : -1;
        if (!fa && fb) return sortOrder === 'asc' ? 1 : 1;
        return 0;
      });
  }, [decomisos, filterDesde, filterHasta, filterQuery, sortField, sortOrder]);

  const destinoOptions = [
    { value: 'incineracion', label: 'Incineración' },
    { value: 'rendering', label: 'Rendering' },
    { value: 'entierro', label: 'Entierro' },
    { value: 'desnaturalizacion', label: 'Desnaturalización' },
    { value: 'otro', label: 'Otro' },
  ];

  const formatDetalleDestino = (destino) =>
    destino ? destino.replace('_', ' ') : '—';

  const handleSaveEdit = async () => {
    if (!editingDecomiso) return;
    const errors = [];

    if (!editingDecomiso.fecha_decomiso) {
      errors.push('La fecha del decomiso es obligatoria.');
    }

    // Filtrar detalles no eliminados para validaciones y envío
    const detallesActivos = (editingDecomiso.detalles || []).filter((det) => !det.isDeleted);
    const eliminarDecomisoCompleto = detallesActivos.length === 0;

    const totalAnimalesAfectados = detallesActivos.reduce((sum, det) => {
      const animales = det.animales_afectados != null ? Number(String(det.animales_afectados).trim()) : 0;
      return sum + animales;
    }, 0);

    if (totalAnimalesAfectados > editingDecomiso.cantidad_faena) {
      errors.push(
        `La cantidad total de animales afectados (${totalAnimalesAfectados}) no puede superar la cantidad faenada (${editingDecomiso.cantidad_faena}).`
      );
    }

    const detallesPayload = detallesActivos.map((det, idx) => {
      const row = idx + 1;
      const cantidad = det.cantidad != null ? String(det.cantidad).trim() : '';
      const destino = String(det.destino_decomiso || '').trim();
      const pesoStr = det.peso_kg != null ? String(det.peso_kg).trim() : '';
      const animales = det.animales_afectados != null ? String(det.animales_afectados).trim() : '';
      const tipoParteId = det.id_tipo_parte_deco || '';
      const parteId = det.id_parte_decomisada || '';

      if (!cantidad || Number(cantidad) <= 0) {
        errors.push(`Detalle ${row}: Cantidad debe ser mayor que 0.`);
      }
      if (!destino) {
        errors.push(`Detalle ${row}: Debés seleccionar un destino.`);
      }
      if (pesoStr !== '' && Number.isNaN(Number(pesoStr.replace(',', '.')))) {
        errors.push(`Detalle ${row}: Peso inválido.`);
      }
      // Validación para detalles nuevos: deben tener tipo y parte seleccionados
      if (det.isNewDetail) {
        if (!tipoParteId) {
          errors.push(`Detalle ${row}: Debés seleccionar un tipo de parte.`);
        }
        if (!parteId) {
          errors.push(`Detalle ${row}: Debés seleccionar una parte decomisada.`);
        }
      }

      return {
        id_parte_decomisada: parteId || det.id_parte_decomisada,
        id_afeccion: det.id_afeccion || null,
        cantidad: Number(cantidad),
        animales_afectados: animales ? Number(animales) : 0,
        peso_kg: pesoStr ? Number(pesoStr.replace(',', '.')) : 0,
        destino_decomiso: destino,
        observaciones: det.observaciones || null,
        fecha_decomiso: formatDateForAPI(editingDecomiso.fecha_decomiso),
      };
    });

    if (errors.length > 0) {
      setEditErrors(errors);
      return;
    }

    if (
      eliminarDecomisoCompleto &&
      !(await confirmar('No quedan detalles activos. ¿Deseas eliminar el decomiso completo?', { title: 'Eliminar decomiso' }))
    ) {
      return;
    }

    setEditSaving(true);
    try {
      if (eliminarDecomisoCompleto) {
        await api.delete(`/decomisos/${editingDecomiso.id_decomiso}`);
        setDecomisos((prev) =>
          prev.filter((d) => d.id_decomiso !== editingDecomiso.id_decomiso),
        );
        closeEditModal();
        return;
      }

      const res = await api.put(
        `/decomisos/${editingDecomiso.id_decomiso}`,
        detallesPayload,
      );
      console.log('[DecomisosCargadosPage] Decomiso editado:', res.data);
      setDecomisos((prev) => {
        const updated = prev.map((d) =>
          d.id_decomiso === editingDecomiso.id_decomiso
            ? {
                ...d,
                fecha_decomiso: formatDateForAPI(editingDecomiso.fecha_decomiso),
                detalles: detallesActivos.map((det) => ({
                  ...det,
                  cantidad: Number(det.cantidad),
                  animales_afectados: det.animales_afectados
                    ? Number(det.animales_afectados)
                    : 0,
                  peso_kg: det.peso_kg ? Number(det.peso_kg.replace(',', '.')) : 0,
                })),
                cantidad_decomisada: detallesActivos.reduce(
                  (sum, det) => sum + (Number(det.animales_afectados) || 0),
                  0,
                ),
              }
            : d,
        );
        return [...updated].sort((a, b) => {
          const fa = parseDateString(a.fecha_decomiso);
          const fb = parseDateString(b.fecha_decomiso);
          if (!fa && !fb) return 0;
          if (!fa) return 1;
          if (!fb) return -1;
          return fb - fa;
        });
      });
      closeEditModal();
      mostrarAviso('success', 'Decomiso modificado correctamente.');
    } catch (err) {
      console.error('[DecomisosCargadosPage] Error editando decomiso:', err);
      const msg = err?.response?.data?.error || 'No se pudo guardar el decomiso.';
      setEditErrors([msg]);
    } finally {
      setEditSaving(false);
    }
  };

  /* ---------------------------------------------------------- */
  /*  Paginación                                                */
  /* ---------------------------------------------------------- */
  React.useEffect(() => {
    setCurrentPage(1);
  }, [filterDesde, filterHasta, filterQuery, sortField, sortOrder]);

  const totalPages = Math.ceil(visibleDecomisos.length / rowsPerPage);
  const paginatedDecomisos = visibleDecomisos.slice(
    (currentPage - 1) * rowsPerPage,
    currentPage * rowsPerPage
  );

  const renderPaginacion = () => {
    if (totalPages <= 1) return null;

    // Crear un Set con las páginas a mostrar
    const paginasAMostrar = new Set();

    // Siempre agregar primera y última página
    paginasAMostrar.add(1);
    if (totalPages > 1) paginasAMostrar.add(totalPages);

    // Agregar página actual y sus 2 vecinas (una anterior, actual, una siguiente)
    if (currentPage > 1) paginasAMostrar.add(currentPage - 1);
    paginasAMostrar.add(currentPage);
    if (currentPage < totalPages) paginasAMostrar.add(currentPage + 1);

    // Convertir a array y ordenar
    const paginas = Array.from(paginasAMostrar).sort((a, b) => a - b);

    return (
      <>
        <div className="text-center text-xs text-slate-500 mb-2">
          Mostrando {paginatedDecomisos.length} de {visibleDecomisos.length} decomisos
        </div>
        <div className="mt-8 flex justify-center items-center gap-2 flex-wrap">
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

          {paginas.map((page, idx) => (
            <div key={page} style={{ display: 'contents' }}>
              {/* Mostrar ellipsis si hay gap entre páginas */}
              {idx > 0 && paginas[idx - 1] + 1 < page && (
                <span className="text-slate-500 text-sm">…</span>
              )}

              <button
                onClick={() => setCurrentPage(page)}
                className={`px-3 py-1 rounded-full text-sm font-semibold transition ${
                  currentPage === page
                    ? 'bg-green-700 text-white shadow'
                    : 'bg-white text-green-700 border border-green-700 hover:bg-green-50'
                }`}
              >
                {page}
              </button>
            </div>
          ))}

          <button
            onClick={() => setCurrentPage((p) => Math.min(p + 1, totalPages))}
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
      </>
    );
  };

  /* ---------------------------------------------------------- */
  /*  Card móvil                                                */
  /* ---------------------------------------------------------- */
  const DecomisoCard = ({ d }) => (
    <div className="rounded-xl shadow-sm border p-4 mb-4 bg-white border-slate-200 transition hover:shadow-md">
      <div className="flex justify-between items-start mb-2">
        <span className="text-xs text-slate-500">
          {formatFecha(d.fecha_decomiso)}
        </span>
        <span className="text-sm font-semibold text-green-800">
          Faena #{d.n_tropa}
        </span>
      </div>
      <div className="text-sm text-slate-700 space-y-1">
        <p>
          <strong>DTE/DTU:</strong> {d.dte_dtu || '—'}
        </p>
        <p>
          <strong>Planta:</strong> {plantaLabel(d)}
        </p>
        <p>
          <strong>Cant. Tropa:</strong> {d.cantidad_tropa}
        </p>
        <p>
          <strong>Faenados:</strong> {d.cantidad_faena}
        </p>
        <p>
          <strong>Decomisados:</strong> {d.cantidad_decomisada}
        </p>
      </div>

      {/* Detalles del decomiso */}
      {d.detalles && d.detalles.length > 0 && (
        <div className="mt-3 pt-3 border-t border-slate-200">
          <p className="text-xs font-semibold text-slate-600 mb-2">Detalles del decomiso:</p>
          <div className="space-y-2">
            {d.detalles.map((det, idx) => (
              <div key={idx} className="bg-slate-50 rounded p-2 text-xs">
                <p className="font-semibold text-slate-700">{det.nombre_parte || '—'}</p>
                <p className="text-slate-600">
                  {det.nombre_tipo_parte && <span>{det.nombre_tipo_parte} • </span>}
                  {det.afeccion && <span>{det.afeccion}</span>}
                </p>
                <p className="text-slate-600 mt-1">
                  Cantidad: <span className="font-semibold">{det.cantidad}</span>
                  {det.peso_kg && <span> • Peso: {det.peso_kg}kg</span>}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="mt-4 flex flex-wrap justify-start gap-2">
        {isEditableDecomiso(d.fecha_decomiso || d.fecha) && (
          <button
            onClick={() => handleOpenEdit(d)}
            className="px-3 py-1.5 rounded-md text-sm font-medium transition whitespace-nowrap bg-amber-50 text-amber-700 hover:bg-amber-100"
          >
            <HiOutlinePencilSquare className="inline-block align-[-3px] mr-1" aria-hidden="true" />Editar
          </button>
        )}
        <Link
          to={`/decomisos/detalle/${d.id_decomiso}`}
          className="inline-block px-3 py-1.5 rounded-md text-sm font-medium transition whitespace-nowrap bg-blue-50 text-blue-700 hover:bg-blue-100"
        >
          <HiOutlineDocumentText className="inline-block align-[-3px] mr-1" aria-hidden="true" />Resumen
        </Link>
      </div>
    </div>
  );

  const clearFilters = () => {
    setFilterDesde('');
    setFilterHasta('');
    setFilterQuery('');
    setFiltroPlanta('');
    setSortField('fecha');
    setSortOrder('desc');
    setCurrentPage(1);
  };

  

  /* ---------------------------------------------------------- */
  /*  Vista principal                                           */
  /* ---------------------------------------------------------- */

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100 px-3 py-6 sm:px-6 sm:py-8 lg:px-8">
      {dialogoConfirmacion}
      <AppNotification
        show={aviso.show}
        message={aviso.text}
        type={aviso.type}
        onClose={() => setAviso({ show: false, type: 'success', text: '' })}
      />
      <header className="mb-6">
        <PageTitle icon={HiOutlineArchiveBox} subtitle="Decomisos registrados; hacé clic en una fila para ver su detalle" className="mb-10">
          Decomisos Cargados
        </PageTitle>
      </header>

      {/* debug panel removed */}

      <div className="mb-6 max-w-5xl xl:max-w-6xl mx-auto">
        {/* Pantallas anchas (xl): todos los filtros en una sola línea; más angostas: se acomodan en filas */}
        <div className="grid gap-4 xl:flex xl:items-end xl:gap-2">
          <div className="grid gap-3 sm:grid-cols-2 items-end xl:flex xl:gap-2 xl:shrink-0">
            <label className="flex flex-col text-sm text-slate-600 xl:w-[8.5rem]">
              <div className="flex items-center justify-between mb-1">
                <span className="font-semibold">Desde</span>
                {filterDesde && (
                  <button
                    type="button"
                    onClick={() => setFilterDesde('')}
                    className="text-xs text-blue-500 hover:text-blue-700 hover:underline transition"
                    title="Limpiar fecha desde"
                  >
                    Limpiar
                  </button>
                )}
              </div>
              <input
                id="filterDesde"
                type="date"
                value={filterDesde}
                onChange={(e) => setFilterDesde(e.target.value)}
                max={getTodayDateString()}
                className="rounded-lg border-2 border-gray-200 bg-gray-50 px-2 py-3 text-sm text-gray-700 transition-all duration-200 focus:border-green-500 focus:ring-4 focus:ring-green-100 focus:outline-none hover:border-green-300"
              />
            </label>

            <label className="flex flex-col text-sm text-slate-600 xl:w-[8.5rem]">
              <div className="flex items-center justify-between mb-1">
                <span className="font-semibold">Hasta</span>
                {filterHasta && (
                  <button
                    type="button"
                    onClick={() => setFilterHasta('')}
                    className="text-xs text-blue-500 hover:text-blue-700 hover:underline transition"
                    title="Limpiar fecha hasta"
                  >
                    Limpiar
                  </button>
                )}
              </div>
              <input
                id="filterHasta"
                type="date"
                value={filterHasta}
                onChange={(e) => setFilterHasta(e.target.value)}
                disabled={isRangeInvalid}
                max={getTodayDateString()}
                className={`rounded-lg border-2 px-2 py-3 text-sm text-gray-700 transition-all duration-200 focus:outline-none ${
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
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 xl:flex xl:flex-1 xl:items-end gap-3 xl:gap-2 min-w-0">
            <label className="flex flex-col text-sm text-slate-600 w-full sm:col-span-2 xl:col-span-1 xl:grow xl:basis-28 xl:min-w-0">
              <span className="mb-1 font-semibold truncate" title="Buscar por tropa, planta o DTE">Buscar (tropa / planta / DTE)</span>
              <input
                type="text"
                value={filterQuery}
                onChange={(e) => setFilterQuery(e.target.value)}
                placeholder="Ej: 123, Planta X, DTE123"
                className="rounded-lg border-2 border-gray-200 bg-gray-50 px-4 py-3 text-sm text-gray-700 transition-all duration-200 focus:border-green-500 focus:ring-4 focus:ring-green-100 focus:outline-none hover:border-green-300"
              />
            </label>

            {/* Planta: solo Admin / Superadmin */}
            <FiltroPlanta
              value={filtroPlanta}
              onChange={(id) => {
                setFiltroPlanta(id);
                setCurrentPage(1);
              }}
              className="flex flex-col text-sm text-slate-600 w-full xl:w-auto xl:basis-[12rem] xl:min-w-0"
              labelClassName="mb-1 font-semibold text-sm text-slate-600"
            />

            <label className="flex flex-col text-sm text-slate-600 xl:basis-[8rem] xl:min-w-0">
              <span className="mb-1 font-semibold">Ordenar por</span>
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
            </label>

            <label className="flex flex-col text-sm text-slate-600 xl:basis-[9.5rem] xl:min-w-0">
              <span className="mb-1 font-semibold">Dirección</span>
              <SelectField
                value={sortOrder ? { value: sortOrder, label: sortOrder === 'desc' ? 'Descendente' : 'Ascendente' } : null}
                onChange={(sel) => setSortOrder(sel?.value || 'desc')}
                options={[
                  { value: 'desc', label: 'Descendente' },
                  { value: 'asc', label: 'Ascendente' },
                ]}
                placeholder="Dirección"
                maxMenuHeight={120}
              />
            </label>
            <div className="self-end sm:col-span-2 xl:col-span-1 xl:shrink-0">
              <button
                onClick={clearFilters}
                title="Limpiar filtros"
                aria-label="Limpiar filtros"
                className="w-full xl:w-12 xl:h-12 xl:flex xl:items-center xl:justify-center px-3 py-3 bg-slate-100 text-slate-700 rounded-lg font-semibold text-sm hover:bg-slate-200 transition whitespace-nowrap"
              >
                <span className="xl:hidden">Limpiar filtros</span>
                <HiOutlineXMark className="hidden xl:inline-block" size={20} aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>
      </div>

      {editModalOpen && editingDecomiso && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-3 sm:p-4">
          <div className="w-full max-w-5xl overflow-y-auto max-h-[calc(100vh-1.5rem)] sm:max-h-[90vh] rounded-2xl sm:rounded-3xl bg-white shadow-2xl ring-1 ring-slate-200">
            <div className="flex items-start justify-between gap-3 border-b border-slate-200 px-4 sm:px-6 py-4">
              <div>
                <h2 className="text-xl font-bold text-slate-900">Editar Decomiso</h2>
                <p className="text-sm text-slate-500 mt-1">
                  Editá los datos del decomiso dentro de los 7 días de registro.
                </p>
              </div>
              <button
                onClick={closeEditModal}
                className="rounded-full bg-slate-100 text-slate-700 px-3 py-2 hover:bg-slate-200"
              >
                Cerrar
              </button>
            </div>

            <div className="px-4 sm:px-6 py-5 space-y-5" ref={editModalContentRef}>
              {editErrors.length > 0 && (
                <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
                  <p className="font-semibold mb-2">Corrige los siguientes errores:</p>
                  <ul className="list-disc list-inside space-y-1">
                    {editErrors.map((err, idx) => (
                      <li key={idx}>{err}</li>
                    ))}
                  </ul>
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <p className="text-xs font-semibold text-slate-500 uppercase mb-2">Tropa</p>
                  <p className="text-sm text-slate-800 font-semibold">{editingDecomiso.n_tropa}</p>
                </div>
                <div>
                  <p className="text-xs font-semibold text-slate-500 uppercase mb-2">Planta</p>
                  <p className="text-sm text-slate-800">{plantaLabel(editingDecomiso)}</p>
              </div>
                <div>
                  <label className="text-xs font-semibold text-slate-500 uppercase mb-2 block">Fecha Decomiso</label>
                  <input
                    type="date"
                    value={editingDecomiso.fecha_decomiso || ''}
                    onChange={(e) =>
                      setEditingDecomiso((prev) => ({
                        ...prev,
                        fecha_decomiso: e.target.value,
                      }))
                    }
                    className="w-full rounded-xl border border-slate-300 bg-slate-50 px-4 py-3 text-sm text-slate-900 focus:border-green-500 focus:ring-4 focus:ring-green-100 outline-none"
                  />
                </div>
              </div>

              <div>
                <p className="font-semibold text-slate-900 mb-3">Detalles del decomiso</p>
                {(editingDecomiso.detalles || []).filter((det) => !det.isDeleted).length === 0 && (
                  <p className="mb-3 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">
                    No quedan detalles activos. Al guardar se eliminará el decomiso completo.
                  </p>
                )}
                <div className="space-y-4">
                  {(editingDecomiso.detalles || []).filter((det) => !det.isDeleted).map((det, detIdx) => {
                    const isNewDetail = det.isNewDetail;
                    const tipoSelected = tiposParte.find((t) => String(t.id_tipo_parte_deco) === String(det.id_tipo_parte_deco));
                    const partesDelTipo = partes.filter((p) => String(p.id_tipo_parte_deco) === String(det.id_tipo_parte_deco));
                    const afeccionSelected = afecciones.find((a) => String(a.id_afeccion) === String(det.id_afeccion));

                    return (
                      <div key={detIdx} className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                        {isNewDetail ? (
                          <>
                            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-4">
                              <div>
                                <label className="text-xs font-semibold text-slate-500 block mb-2">Tipo de Parte</label>
                                <select
                                  value={det.id_tipo_parte_deco || ''}
                                  onChange={(e) => {
                                    updateEditingDetalle(detIdx, 'id_tipo_parte_deco', e.target.value);
                                    updateEditingDetalle(detIdx, 'id_parte_decomisada', '');
                                  }}
                                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm focus:border-green-500 focus:ring-4 focus:ring-green-100 outline-none"
                                >
                                  <option value="">Seleccionar</option>
                                  {tiposParte.map((tipo) => (
                                    <option key={tipo.id_tipo_parte_deco} value={tipo.id_tipo_parte_deco}>
                                      {tipo.nombre_tipo_parte || tipo.nombre}
                                    </option>
                                  ))}
                                </select>
                              </div>
                              <div>
                                <label className="text-xs font-semibold text-slate-500 block mb-2">Parte Decomisada</label>
                                <select
                                  value={det.id_parte_decomisada || ''}
                                  onChange={(e) => updateEditingDetalle(detIdx, 'id_parte_decomisada', e.target.value)}
                                  disabled={!det.id_tipo_parte_deco}
                                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm focus:border-green-500 focus:ring-4 focus:ring-green-100 outline-none disabled:opacity-50 disabled:cursor-not-allowed"
                                >
                                  <option value="">Seleccionar</option>
                                  {partesDelTipo.map((parte) => (
                                    <option key={parte.id_parte_decomisada} value={parte.id_parte_decomisada}>
                                      {parte.nombre_parte || parte.nombre}
                                    </option>
                                  ))}
                                </select>
                              </div>
                              <div>
                                <label className="text-xs font-semibold text-slate-500 block mb-2">Afección</label>
                                <select
                                  value={det.id_afeccion || ''}
                                  onChange={(e) => updateEditingDetalle(detIdx, 'id_afeccion', e.target.value)}
                                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm focus:border-green-500 focus:ring-4 focus:ring-green-100 outline-none"
                                >
                                  <option value="">Seleccionar</option>
                                  {afecciones.map((afec) => (
                                    <option key={afec.id_afeccion} value={afec.id_afeccion}>
                                      {afec.descripcion} {afec.especie ? `- ${afec.especie}` : ''}
                                    </option>
                                  ))}
                                </select>
                              </div>
                            </div>
                          </>
                        ) : (
                          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 mb-3">
                            <div>
                              <p className="text-xs text-slate-500 uppercase mb-1">Parte</p>
                              <p className="text-sm font-semibold text-slate-800">{det.nombre_parte || '—'}</p>
                            </div>
                            <div>
                              <p className="text-xs text-slate-500 uppercase mb-1">Tipo</p>
                              <p className="text-sm text-slate-800">{det.nombre_tipo_parte || '—'}</p>
                            </div>
                            <div>
                              <p className="text-xs text-slate-500 uppercase mb-1">Afección</p>
                              <p className="text-sm text-slate-800">{det.afeccion || '—'}</p>
                            </div>
                          </div>
                        )}

                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-3">
                          <div>
                            <label className="text-xs font-semibold text-slate-500">Cantidad</label>
                            <input
                              type="number"
                              min="0"
                              value={det.cantidad ?? ''}
                              onChange={(e) => updateEditingDetalle(detIdx, 'cantidad', e.target.value)}
                              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm focus:border-green-500 focus:ring-4 focus:ring-green-100 outline-none"
                            />
                          </div>
                          <div>
                            <label className="text-xs font-semibold text-slate-500">Peso (kg)</label>
                            <input
                              type="text"
                              value={det.peso_kg ?? ''}
                              onChange={(e) => updateEditingDetalle(detIdx, 'peso_kg', e.target.value)}
                              placeholder="0,0"
                              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm focus:border-green-500 focus:ring-4 focus:ring-green-100 outline-none"
                            />
                          </div>
                          <div>
                            <label className="text-xs font-semibold text-slate-500">Animales afectados</label>
                            <input
                              type="number"
                              min="0"
                              value={det.animales_afectados ?? ''}
                              onChange={(e) => updateEditingDetalle(detIdx, 'animales_afectados', e.target.value)}
                              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm focus:border-green-500 focus:ring-4 focus:ring-green-100 outline-none"
                            />
                          </div>
                          <div>
                            <label className="text-xs font-semibold text-slate-500">Destino</label>
                            <select
                              value={det.destino_decomiso || ''}
                              onChange={(e) => updateEditingDetalle(detIdx, 'destino_decomiso', e.target.value)}
                              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm focus:border-green-500 focus:ring-4 focus:ring-green-100 outline-none"
                            >
                              <option value="">Seleccionar</option>
                              {destinoOptions.map((opt) => (
                                <option key={opt.value} value={opt.value}>
                                  {opt.label}
                                </option>
                              ))}
                            </select>
                          </div>
                          <div>
                            <label className="text-xs font-semibold text-slate-500">Observaciones</label>
                            <input
                              type="text"
                              value={det.observaciones || ''}
                              onChange={(e) => updateEditingDetalle(detIdx, 'observaciones', e.target.value)}
                              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm focus:border-green-500 focus:ring-4 focus:ring-green-100 outline-none"
                            />
                          </div>
                        </div>

                        {!det.isDeleted && (
                          <div className="mt-3 pt-3 border-t border-slate-200">
                            <button
                              type="button"
                              onClick={() => removeEditingDetalle(detIdx)}
                              className="text-xs text-red-600 font-semibold hover:text-red-800 transition"
                            >
                              <HiOutlineXMark className="inline-block align-[-3px] mr-1" aria-hidden="true" />Eliminar este detalle
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>

                <div className="mt-4">
                  <button
                    type="button"
                    onClick={addNewEditingDetalle}
                    className="px-4 py-2 bg-slate-200 text-slate-800 rounded-lg font-semibold hover:bg-slate-300 transition"
                  >
                    <HiOutlinePlus className="inline-block align-[-3px] mr-1" aria-hidden="true" />Agregar detalle
                  </button>
                </div>
              </div>

              <div className="flex flex-col gap-3 sm:flex-row sm:justify-end sm:items-center">
                <button
                  type="button"
                  onClick={closeEditModal}
                  className="rounded-full border border-slate-300 bg-white px-5 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-50 transition"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  onClick={handleSaveEdit}
                  disabled={editSaving}
                  className={`rounded-full px-5 py-3 text-sm font-semibold text-white transition ${
                    editSaving
                      ? 'bg-slate-400 cursor-not-allowed'
                      : (editingDecomiso.detalles || []).filter((det) => !det.isDeleted).length === 0
                        ? 'bg-red-700 hover:bg-red-800'
                        : 'bg-green-700 hover:bg-green-800'
                  }`}
                >
                  {editSaving
                    ? 'Guardando...'
                    : (editingDecomiso.detalles || []).filter((det) => !det.isDeleted).length === 0
                      ? 'Eliminar decomiso'
                      : 'Guardar cambios'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {loading ? (
        <TableSkeleton rows={8} columns={8} label="Cargando decomisos..." />
      ) : error ? (
        <div className="text-center text-red-600 mt-10">
          <p className="text-base"><HiOutlineXCircle className="inline-block align-[-3px] mr-1 text-red-600" aria-hidden="true" />{error}</p>
        </div>
      ) : paginatedDecomisos.length === 0 ? (
        <div className="text-center text-slate-500 mt-10">
          <p className="text-base"><HiOutlineInbox className="inline-block align-[-3px] mr-1 text-slate-400" aria-hidden="true" />No hay decomisos cargados.</p>
        </div>
      ) : (
        <>
          {isMobile ? (
            <div className="max-w-2xl mx-auto space-y-4">
              {paginatedDecomisos.map((d) => (
                <DecomisoCard key={d.id_decomiso} d={d} />
              ))}
            </div>
          ) : (
            <div className="w-full max-w-full">
              <div ref={tableScrollRef} className="floating-horizontal-scroll-container w-full overflow-x-auto rounded-xl shadow-xl ring-1 ring-slate-200">
                <table className="min-w-[900px] w-full text-sm text-center text-slate-700">
                  <thead className="bg-green-700 text-white text-[13px] font-semibold">
                    <tr>
                      <th className="px-3 py-3">Fecha Decomiso</th>
                      <th className="px-3 py-3">N° Tropa</th>
                      <th className="px-3 py-3">Planta</th>
                      <th className="px-3 py-3">DTE / DTU</th>
                      <th className="px-3 py-3">Cant. Tropa</th>
                      <th className="px-3 py-3">Faenados</th>
                      <th className="px-3 py-3">Decomisados</th>
                      <th className="px-3 py-3">Acciones</th>
                    </tr>
                  </thead>
                  <tbody>
                    {paginatedDecomisos.map((d, idx) => {
                      console.log(`[DecomisosCargadosPage] Fila ${idx}:`, d);
                      const isExpanded = expandedDecomiso === d.id_decomiso;
                      return (
                        <React.Fragment key={d.id_decomiso}>
                          <tr
                            className="border-b bg-white hover:bg-green-50 transition cursor-pointer"
                            onClick={(e) => esClicDeFila(e) && setExpandedDecomiso(isExpanded ? null : d.id_decomiso)}
                          >
                            <td className="px-3 py-3">
                              {formatFecha(d.fecha_decomiso)}
                            </td>
                            <td className="px-3 py-3 font-semibold text-green-800">
                              {d.n_tropa}
                            </td>
                            <td className="px-3 py-3">
                              {plantaLabel(d)}
                            </td>
                            <td className="px-3 py-3 truncate">
                              {d.dte_dtu || '—'}
                            </td>
                            <td className="px-3 py-3">{d.cantidad_tropa}</td>
                            <td className="px-3 py-3">{d.cantidad_faena}</td>
                            <td className="px-3 py-3 font-semibold">
                              {d.cantidad_decomisada}
                            </td>
                            <td className="px-3 py-3">
                              <div className="flex items-center justify-center gap-2">
                              {isEditableDecomiso(d.fecha_decomiso || d.fecha) && (
                                <button
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleOpenEdit(d);
                                  }}
                                  className="px-3 py-1.5 rounded-md text-sm font-medium transition whitespace-nowrap bg-amber-50 text-amber-700 hover:bg-amber-100"
                                >
                                  <HiOutlinePencilSquare className="inline-block align-[-3px] mr-1" aria-hidden="true" />Editar
                                </button>
                              )}
                              <Link
                                to={`/decomisos/detalle/${d.id_decomiso}`}
                                onClick={(e) => e.stopPropagation()}
                                className="inline-block px-3 py-1.5 rounded-md text-sm font-medium transition whitespace-nowrap bg-blue-50 text-blue-700 hover:bg-blue-100"
                              >
                                <HiOutlineDocumentText className="inline-block align-[-3px] mr-1" aria-hidden="true" />Resumen
                              </Link>
                              </div>
                            </td>
                          </tr>

                          {/* Fila expandida con detalles */}
                          {isExpanded && d.detalles && d.detalles.length > 0 && (
                            <tr className="bg-slate-50 border-b">
                              <td colSpan="8" className="px-6 py-4">
                                <div className="bg-white rounded-lg p-4 border border-slate-200">
                                  <p className="font-semibold text-slate-700 mb-3 text-sm">
                                    <HiOutlineClipboardDocumentList className="inline-block align-[-3px] mr-1 text-green-700" aria-hidden="true" />Detalles del Decomiso ({d.detalles.length})
                                  </p>
                                  <div className="space-y-2">
                                    {d.detalles.map((det, detIdx) => (
                                      <div
                                        key={detIdx}
                                        className="bg-slate-100 rounded p-3 text-sm grid grid-cols-1 sm:grid-cols-2 gap-3"
                                      >
                                        <div>
                                          <p className="font-semibold text-slate-800">
                                            {det.nombre_parte || '—'}
                                          </p>
                                          <p className="text-xs text-slate-600 mt-1">
                                            {det.nombre_tipo_parte && <span>{det.nombre_tipo_parte} • </span>}
                                            {det.afeccion && <span>{det.afeccion}</span>}
                                          </p>
                                        </div>
                                        <div className="text-right">
                                          <p className="text-slate-700">
                                            <span className="font-semibold">Cant: {det.cantidad}</span>
                                          </p>
                                          {det.peso_kg && (
                                            <p className="text-xs text-slate-600">
                                              Peso: {det.peso_kg}kg
                                            </p>
                                          )}
                                          {det.destino_decomiso && (
                                            <p className="text-xs text-slate-600">
                                              Destino: {det.destino_decomiso}
                                            </p>
                                          )}
                                        </div>
                                      </div>
                                    ))}
                                  </div>
                                </div>
                              </td>
                            </tr>
                          )}
                        </React.Fragment>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              <FloatingHorizontalScrollbar scrollContainerRef={tableScrollRef} />
            </div>
          )}

          {/* ✅ Paginación única (sin duplicados) */}
          {renderPaginacion()}
        </>
      )}
    </div>
  );
};

export default DecomisosCargadosPage;
