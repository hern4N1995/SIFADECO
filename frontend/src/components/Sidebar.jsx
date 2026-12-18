import { useState, useEffect, useRef, createElement } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { HiMenu, HiX } from 'react-icons/hi';
import {
  HiOutlineUserCircle,
  HiOutlineClipboardDocumentList,
  HiOutlineCheckCircle,
  HiOutlinePlusCircle,
  HiOutlineQueueList,
  HiOutlineScissors,
  HiOutlineArchiveBox,
  HiOutlineCalendarDays,
  HiOutlineChartBar,
  HiOutlineDocumentChartBar,
  HiOutlineUsers,
  HiOutlineMap,
  HiOutlineSquares2X2,
  HiOutlineMapPin,
  HiOutlineBuildingOffice2,
  HiOutlineIdentification,
  HiOutlineUserGroup,
  HiOutlineHeart,
  HiOutlineExclamationCircle,
  HiOutlinePuzzlePiece,
  HiOutlineTag,
  HiOutlineSwatch,
  HiOutlineRectangleStack,
  HiOutlineTrash,
  HiOutlineShieldCheck,
  HiOutlinePencilSquare,
} from 'react-icons/hi2';
import { motion, AnimatePresence } from 'framer-motion';
import { esSuperAdmin } from '../utils/roles';

// Cada sección tiene una lista de grupos; un grupo sin "title" se muestra sin encabezado.
const menuConfig = [
  {
    prefix: '/perfil',
    title: 'Mi Perfil',
    roles: ['1', '2', '3'],
    groups: [{ items: [{ to: '/perfil', label: 'Ver Perfil', end: true, icon: HiOutlineUserCircle }] }],
  },
  {
    prefix: '/faena',
    title: 'Gestión de Faena',
    roles: ['1', '2', '3'],
    groups: [
      {
        items: [
          { to: '/faena', label: 'Tropas a Faenar', end: true, icon: HiOutlineClipboardDocumentList },
          { to: '/faena/faenas-realizadas', label: 'Faenas Realizadas', icon: HiOutlineCheckCircle },
        ],
      },
    ],
  },
  {
    prefix: '/tropa',
    title: 'Gestión de Tropa',
    roles: ['1', '2', '3'],
    groups: [
      {
        items: [
          { to: '/tropa', label: 'Ingreso de Tropa', end: true, icon: HiOutlinePlusCircle },
          { to: '/tropas-cargadas', label: 'Tropas Cargadas', icon: HiOutlineQueueList },
        ],
      },
    ],
  },
  {
    prefix: '/decomiso',
    title: 'Gestión de Decomisos',
    roles: ['1', '2', '3'],
    groups: [
      {
        items: [
          { to: '/decomisos', label: 'Faenas a Decomisar', end: true, icon: HiOutlineScissors },
          { to: '/decomisos/cargados', label: 'Decomisos Cargados', icon: HiOutlineArchiveBox },
        ],
      },
    ],
  },
  {
    prefix: '/informes',
    title: 'Gestión de Informe',
    roles: ['1', '2', '3'],
    groups: [
      {
        items: [
          { to: '/informes', label: 'Informe Mensual', end: true, icon: HiOutlineCalendarDays },
          { to: '/informes/faena', label: 'Informe de Faena', icon: HiOutlineChartBar },
          { to: '/informes/decomisos', label: 'Informe de Decomisos', icon: HiOutlineDocumentChartBar },
        ],
      },
    ],
  },
  {
    prefix: '/admin',
    title: 'Gestión Administrativa',
    roles: ['1', '2'],
    groups: [
      {
        title: 'Accesos',
        items: [{ to: '/admin/usuarios', label: 'Usuarios', icon: HiOutlineUsers }],
      },
      {
        title: 'Ubicación',
        items: [
          { to: '/admin/provincias', label: 'Provincias', icon: HiOutlineMap },
          { to: '/admin/departamentos', label: 'Departamentos', icon: HiOutlineSquares2X2 },
          { to: '/admin/localidades', label: 'Localidades', icon: HiOutlineMapPin },
        ],
      },
      {
        title: 'Establecimientos y personas',
        items: [
          { to: '/admin/plantas', label: 'Plantas', icon: HiOutlineBuildingOffice2 },
          { to: '/admin/titulares', label: 'Titulares', icon: HiOutlineIdentification },
          { to: '/admin/productores', label: 'Productores', icon: HiOutlineUserGroup },
          // Oculto porque no se usa por ahora. Para mostrarlo de nuevo: quitar "oculto: true".
          { to: '/admin/veterinarios', label: 'Veterinarios', icon: HiOutlineHeart, oculto: true },
        ],
      },
      {
        title: 'Decomisos',
        items: [
          { to: '/admin/afecciones', label: 'Afecciones', icon: HiOutlineExclamationCircle },
          { to: '/admin/partes-decomisadas', label: 'Partes Decomisadas', icon: HiOutlinePuzzlePiece },
          { to: '/admin/tipos-parte-decomisada', label: 'Tipos Decomisada', icon: HiOutlineTag },
        ],
      },
      {
        title: 'Especies',
        items: [
          { to: '/admin/especies', label: 'Especies', icon: HiOutlineSwatch },
          { to: '/admin/categorias-especie', label: 'Categorías por Especie', icon: HiOutlineRectangleStack },
        ],
      },
      {
        title: 'Control',
        items: [
          { to: '/admin/tropas-pendientes-eliminacion', label: 'Pendientes de Eliminación', end: true, icon: HiOutlineTrash },
          { to: '/admin/auditoria', label: 'Auditoría', end: true, superOnly: true, icon: HiOutlineShieldCheck },
          { to: '/admin/correcciones', label: 'Correcciones de carga', end: true, superOnly: true, icon: HiOutlinePencilSquare },
        ],
      },
    ],
  },
];

export default function Sidebar() {
  const { pathname } = useLocation();
  const [open, setOpen] = useState(false);
  const sidebarRef = useRef(null);

  const [user, setUser] = useState(null);

  useEffect(() => {
    try {
      const storedUser = JSON.parse(localStorage.getItem('user'));
      setUser(storedUser);
    } catch {
      setUser(null);
    }
  }, []);

  const rol = user ? String(user.rol) : null;

  const match =
    rol &&
    menuConfig.find(
      ({ prefix, roles }) => pathname.startsWith(prefix) && (roles.includes(rol) || esSuperAdmin(rol))
    );

  // Grupos visibles para el rol (sin ítems "solo superadmin" si no corresponde)
  const grupos = match
    ? match.groups
        .map((g) => ({
          ...g,
          items: g.items.filter(({ superOnly, oculto }) => !oculto && (!superOnly || esSuperAdmin(rol))),
        }))
        .filter((g) => g.items.length > 0)
    : [];
  const conGrupos = grupos.some((g) => g.title);

  const linkClass = ({ isActive }) =>
    `group flex items-center gap-3 px-3 ${conGrupos ? 'py-2' : 'py-2.5'} rounded-xl text-[15px] transition-all duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-white/70 ` +
    (isActive
      ? 'bg-white text-primary font-semibold shadow-md'
      : 'text-white/85 hover:bg-white/15 hover:text-white');

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (sidebarRef.current && !sidebarRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    if (open) {
      document.body.style.overflow = 'hidden';
      document.addEventListener('mousedown', handleClickOutside);
      return () => {
        document.body.style.overflow = 'auto';
        document.removeEventListener('mousedown', handleClickOutside);
      };
    }
  }, [open]);

  const renderMenu = (onItemClick) => (
    <nav className={conGrupos ? 'space-y-5' : ''}>
      {grupos.map((g, gi) => (
        <div key={g.title || gi}>
          {g.title && (
            <p className="px-3 mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-white/60">
              {g.title}
            </p>
          )}
          <div className="space-y-1">
            {g.items.map(({ to, label, end, icon }) => (
              <NavLink key={to} to={to} end={end} className={linkClass} onClick={onItemClick}>
                {icon && createElement(icon, { size: 20, className: 'flex-shrink-0', 'aria-hidden': true })}
                <span className="truncate">{label}</span>
              </NavLink>
            ))}
          </div>
        </div>
      ))}
    </nav>
  );

  const titulo = (
    <h2 className="text-xl font-bold text-white tracking-tight mb-6 pb-4 border-b border-white/20">
      {match?.title}
    </h2>
  );

  return (
    <>
      {!match ? null : (
        <>
          {!open && (
            <button
              onClick={() => setOpen(true)}
              className="lg:hidden print:hidden fixed top-24 left-4 z-40 bg-primary/90 backdrop-blur text-white p-3 rounded-full shadow-xl hover:bg-primary transition"
              aria-label="Abrir menú"
            >
              <HiMenu size={22} />
            </button>
          )}

          <AnimatePresence>
            {open && (
              <>
                {/* Backdrop overlay para móvil */}
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ type: 'tween', duration: 0.2 }}
                  className="fixed inset-0 z-40 bg-black/50 lg:hidden print:hidden"
                  onClick={() => setOpen(false)}
                />
                {/* Sidebar */}
                <motion.div
                  ref={sidebarRef}
                  initial={{ x: '-100%' }}
                  animate={{ x: 0 }}
                  exit={{ x: '-100%' }}
                  transition={{ type: 'tween', duration: 0.3 }}
                  className="barra-sistema fixed inset-y-0 left-0 z-50 w-72 bg-gradient-to-b from-primary to-secondary flex flex-col shadow-2xl print:hidden"
                >
                  <button
                    onClick={() => setOpen(false)}
                    className="absolute top-6 right-4 text-white/80 hover:text-white transition"
                    aria-label="Cerrar menú"
                  >
                    <HiX size={24} />
                  </button>

                  <div className="p-4 sm:p-6 pt-16 sm:pt-20 flex-1 flex flex-col overflow-y-auto">
                    {titulo}
                    {renderMenu(() => setOpen(false))}
                  </div>
                </motion.div>
              </>
            )}
          </AnimatePresence>

          <aside className="barra-sistema hidden lg:flex flex-col w-72 min-w-72 max-w-72 bg-gradient-to-b from-primary to-secondary min-h-screen shadow-xl">
            {/* El menú acompaña el scroll de la página (queda fijo debajo del header) */}
            <div className="sticky top-20 max-h-[calc(100vh-5rem)] overflow-y-auto p-6 sidebar-scroll">
              {titulo}
              {renderMenu()}
            </div>
          </aside>
        </>
      )}
    </>
  );
}
