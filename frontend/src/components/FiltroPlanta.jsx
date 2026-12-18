// Filtro de planta para listados. Solo se muestra a Admin (1) y Superadmin (4):
// el resto de los usuarios ya ve únicamente su propia planta.
import { useEffect, useMemo, useState } from 'react';
import Select from 'react-select';
import api from '../services/api';
import { esAdmin } from '../utils/roles';

function usuarioEsAdmin() {
  try {
    const u = JSON.parse(localStorage.getItem('user') || 'null');
    return esAdmin(u?.rol ?? u?.id_rol);
  } catch {
    return false;
  }
}

const estilos = {
  control: (base, state) => ({
    ...base,
    minHeight: '48px',
    backgroundColor: '#f9fafb',
    border: '2px solid #e5e7eb',
    borderRadius: '0.5rem',
    boxShadow: state.isFocused ? '0 0 0 4px #d1fae5' : 'none',
    '&:hover': { borderColor: '#96f1b7' },
  }),
  singleValue: (base) => ({ ...base, fontSize: '14px', color: '#111827' }),
  placeholder: (base) => ({ ...base, fontSize: '14px', color: '#6b7280' }),
  input: (base) => ({ ...base, fontSize: '14px' }),
  menu: (base) => ({ ...base, borderRadius: '0.5rem', boxShadow: '0 10px 15px -3px rgba(0,0,0,0.1)' }),
  menuPortal: (base) => ({ ...base, zIndex: 60 }),
  option: (base, { isFocused, isSelected }) => ({
    ...base,
    fontSize: '14px',
    padding: '10px 16px',
    backgroundColor: isSelected ? '#15803d' : isFocused ? '#d1fae5' : '#fff',
    color: isSelected ? '#fff' : isFocused ? '#065f46' : '#111827',
  }),
};

/**
 * value: id_planta seleccionado como string ('' = todas)
 * onChange(idPlanta: string)
 */
export default function FiltroPlanta({
  value = '',
  onChange,
  className = 'w-full sm:w-56',
  labelClassName = 'block text-xs sm:text-sm font-semibold text-gray-600 mb-1',
}) {
  const [visible] = useState(usuarioEsAdmin);
  const [plantas, setPlantas] = useState([]);

  useEffect(() => {
    if (!visible) return undefined;
    let vivo = true;
    api
      .get('/plantas')
      .then((res) => {
        if (vivo) setPlantas(Array.isArray(res.data) ? res.data : []);
      })
      .catch(() => {
        if (vivo) setPlantas([]);
      });
    return () => {
      vivo = false;
    };
  }, [visible]);

  const opciones = useMemo(
    () => [
      { value: '', label: 'Todas las plantas' },
      ...plantas
        .map((p) => ({ value: String(p.id_planta ?? p.id ?? ''), label: p.nombre || '—' }))
        .sort((a, b) => a.label.localeCompare(b.label, 'es', { sensitivity: 'base' })),
    ],
    [plantas]
  );

  if (!visible) return null;

  const seleccionada = opciones.find((o) => o.value === String(value ?? '')) || opciones[0];

  return (
    <div className={className}>
      <label className={labelClassName}>Planta</label>
      <Select
        value={seleccionada}
        onChange={(sel) => onChange?.(sel?.value ?? '')}
        options={opciones}
        styles={estilos}
        isSearchable
        noOptionsMessage={() => 'Sin opciones'}
        components={{ IndicatorSeparator: () => null }}
        menuPortalTarget={typeof document !== 'undefined' ? document.body : undefined}
        menuPosition="fixed"
        aria-label="Filtrar por planta"
      />
    </div>
  );
}
