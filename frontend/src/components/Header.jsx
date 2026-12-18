import React, { useState, useEffect, useRef } from 'react';
import { NavLink, useNavigate, useLocation } from 'react-router-dom';
import { HiBars3, HiXMark, HiOutlineUserCircle, HiArrowRightOnRectangle, HiOutlineMoon, HiOutlineSun } from 'react-icons/hi2';
import { motion, AnimatePresence } from 'framer-motion';
import LoginModal from './LoginModal';
import { clearAuthStorage } from '../utils/auth';
import { esAdmin } from '../utils/roles';
import { esModoOscuro, aplicarModoOscuro } from '../utils/tema';

export default function Header() {
  const [loginAbierto, setLoginAbierto] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [perfilOpen, setPerfilOpen] = useState(false);
  const perfilRef = useRef(null);
  const perfilButtonRef = useRef(null);
  const [dropdownPos, setDropdownPos] = useState({ top: 0, right: 0 });

  const [user, setUser] = useState(null);
  // Modo oscuro (se guarda en el navegador; ver utils/tema.js)
  const [oscuro, setOscuro] = useState(esModoOscuro);
  const alternarModoOscuro = () => {
    const nuevo = !oscuro;
    aplicarModoOscuro(nuevo);
    setOscuro(nuevo);
  };
  const location = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    try {
      setUser(JSON.parse(localStorage.getItem('user')));
    } catch {
      setUser(null);
    }
  }, [location]);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (perfilRef.current && !perfilRef.current.contains(e.target)) {
        setPerfilOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handlePerfilToggle = () => {
    if (!perfilOpen && perfilButtonRef.current) {
      // Calcular posición del dropdown
      const rect = perfilButtonRef.current.getBoundingClientRect();
      const newTop = rect.bottom + 8; // 8px debajo del botón
      const newRight = window.innerWidth - rect.right;
      setDropdownPos({ top: newTop, right: newRight });
    }
    setPerfilOpen((prev) => !prev);
  };

  const handleLogout = () => {
    clearAuthStorage();
    setPerfilOpen(false); // ✅ cerrar menú de perfil
    navigate('/inicio');
  };

  const handleVerPerfil = () => {
    setPerfilOpen(false); // ✅ cerrar menú de perfil
    navigate('/perfil');
  };

  const rol = user?.rol;
  const isAdmin = esAdmin(rol) || rol === 2;
  const isUsuario = rol === 3;

  // "prefijos": rutas en las que el botón queda marcado como sección activa.
  // Auditoría y Correcciones (superadmin) están en el menú lateral de Admin (grupo "Control").
  const navLinks = [
    { to: '/inicio', label: 'Inicio', show: true, prefijos: ['/inicio'] },
    { to: '/tropa', label: 'Tropa', show: isAdmin || isUsuario, prefijos: ['/tropa'] },
    { to: '/faena', label: 'Faena', show: isAdmin || isUsuario, prefijos: ['/faena'] },
    { to: '/decomisos', label: 'Decomisos', show: isAdmin || isUsuario, prefijos: ['/decomiso'] },
    { to: '/informes', label: 'Informes', show: isAdmin || isUsuario, prefijos: ['/informes'] },
    { to: '/admin/usuarios', label: 'Admin', show: isAdmin, prefijos: ['/admin'] },
  ];
  const esSeccionActiva = (prefijos) => prefijos.some((p) => location.pathname.startsWith(p));
  const claseNav = (activa) =>
    `px-1.5 sm:px-2 md:px-3 lg:px-4 py-2 rounded-full text-xs sm:text-xs md:text-sm lg:text-sm font-medium transition-all duration-200 whitespace-nowrap focus:outline-none focus-visible:ring-2 focus-visible:ring-white/70 ` +
    (activa
      ? 'bg-white text-primary font-semibold shadow-sm'
      : 'text-white/85 hover:bg-white/15 hover:text-white');

  return (
    <>
      <header className="barra-sistema sticky top-0 z-40 bg-gradient-to-r from-primary to-secondary shadow-md border-b border-white/10">
        {/* Ancho completo: la marca queda alineada con el menú lateral (p-6) */}
        <div className="w-full px-4 sm:px-6">
          <div className="flex items-center justify-between h-20 gap-4">
            {/* Logo + nombre del sistema */}
            <div className="flex items-center gap-3 flex-shrink-0 min-w-0">
              <img
                src="/png/cteslogo.png"
                alt="Gobierno de Corrientes"
                className="h-11 flex-shrink-0 drop-shadow-sm"
              />
              <span className="hidden sm:block h-14 w-px bg-white/30" aria-hidden="true" />
              <span className="flex flex-col leading-tight min-w-0">
                <span className="text-white font-extrabold text-lg sm:text-xl md:text-2xl tracking-tight truncate">
                  SIFADECO
                </span>
                <span className="hidden lg:block text-[11px] font-medium text-white/75 tracking-wide truncate">
                  Ministerio de Producción · Corrientes
                </span>
                <span className="hidden lg:block text-[11px] font-medium text-white/75 tracking-wide truncate">
                  Área de Sistemas
                </span>
              </span>
            </div>

            {/* Desktop nav */}
            <nav className="hidden sm:flex items-center gap-0.5 md:gap-1 lg:gap-1.5 justify-end flex-1">
              {navLinks
                .filter((l) => l.show)
                .map(({ to, label, prefijos }) => (
                  <NavLink
                    key={to}
                    to={to}
                    className={({ isActive }) => claseNav(isActive || esSeccionActiva(prefijos))}
                  >
                    {label}
                  </NavLink>
                ))}

              {!user ? (
                <button
                  onClick={() => setLoginAbierto(true)}
                  className="ml-2 md:ml-4 px-3 md:px-4 py-2 rounded-lg bg-white/0 text-white text-xs sm:text-sm font-medium hover:bg-white/20 transition whitespace-nowrap"
                >
                  Iniciar Sesión
                </button>
              ) : null}
            </nav>

            {/* Perfil - Fuera del nav para que no se oculte */}
            {user && (
              <div className="flex items-center gap-2 md:gap-3 ml-2 md:ml-3 md:pl-4 md:border-l md:border-white/25 flex-shrink-0">
                <span className="text-xs sm:text-sm text-white/85 hidden md:inline whitespace-nowrap">
                  Bienvenido, <span className="font-semibold text-white">{user.nombre}</span>
                </span>

                <div ref={perfilRef}>
                  <button
                    ref={perfilButtonRef}
                    onClick={handlePerfilToggle}
                    aria-haspopup="menu"
                    aria-expanded={perfilOpen}
                    className={`flex items-center gap-1 pl-1 pr-2 py-1 text-white rounded-full transition flex-shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-white/70 ${
                      perfilOpen ? 'bg-white/20' : 'hover:bg-white/15'
                    }`}
                  >
                    <img
                      src="/png/profile.png"
                      alt="Perfil"
                      className="w-8 h-8 rounded-full ring-2 ring-white/60 bg-white/20"
                    />
                    <svg
                      className={`w-4 h-4 text-white transition-transform duration-200 ${perfilOpen ? 'rotate-180' : ''}`}
                      fill="none"
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth="2"
                        d="M19 9l-7 7-7-7"
                      />
                    </svg>
                  </button>

                  {perfilOpen && (
                    <div
                      role="menu"
                      className="fixed min-w-[13rem] bg-white text-slate-700 rounded-xl shadow-xl ring-1 ring-black/5 z-50 overflow-hidden py-1"
                      style={{
                        top: `${dropdownPos.top}px`,
                        right: `${dropdownPos.right}px`,
                      }}
                    >
                      <div className="px-4 py-2 border-b border-slate-100">
                        <p className="text-[11px] uppercase tracking-wide text-slate-400">Sesión iniciada como</p>
                        <p className="text-sm font-semibold text-slate-800 truncate">{user.nombre}</p>
                      </div>
                      <button
                        role="menuitem"
                        onClick={handleVerPerfil}
                        className="w-full flex items-center gap-2 px-4 py-2.5 text-sm text-left hover:bg-green-50 hover:text-primary transition"
                      >
                        <HiOutlineUserCircle size={18} className="flex-shrink-0" />
                        Ver perfil
                      </button>
                      <button
                        role="menuitemcheckbox"
                        aria-checked={oscuro}
                        onClick={alternarModoOscuro}
                        className="w-full flex items-center gap-2 px-4 py-2.5 text-sm text-left hover:bg-green-50 hover:text-primary transition"
                      >
                        {oscuro ? (
                          <HiOutlineSun size={18} className="flex-shrink-0" />
                        ) : (
                          <HiOutlineMoon size={18} className="flex-shrink-0" />
                        )}
                        <span className="flex-1">{oscuro ? 'Modo claro' : 'Modo oscuro'}</span>
                        {/* Interruptor visual */}
                        <span
                          className={`relative inline-flex h-5 w-9 flex-shrink-0 items-center rounded-full transition-colors ${oscuro ? 'bg-green-600' : 'bg-slate-300'}`}
                          aria-hidden="true"
                        >
                          <span
                            className={`inline-block h-4 w-4 rounded-full bg-[#ffffff] shadow transition-transform ${oscuro ? 'translate-x-4' : 'translate-x-0.5'}`}
                          />
                        </span>
                      </button>
                      <button
                        role="menuitem"
                        onClick={handleLogout}
                        className="w-full flex items-center gap-2 px-4 py-2.5 text-sm text-left font-medium text-red-600 hover:bg-red-50 transition"
                      >
                        <HiArrowRightOnRectangle size={18} className="flex-shrink-0" />
                        Cerrar sesión
                      </button>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Mobile menu button and login button */}
            <div className="md:hidden -ml-20 flex items-center gap-2">
              {!user && (
                <button
                  onClick={() => setLoginAbierto(true)}
                  className="px-3 py-2 rounded-lg bg-white text-primary font-semibold hover:bg-white/90 transition whitespace-nowrap text-sm"
                >
                  Iniciar Sesión
                </button>
              )}
              <button
                onClick={() => setMenuOpen(!menuOpen)}
                className="text-white p-2"
              >
                {menuOpen ? <HiXMark size={26} /> : <HiBars3 size={26} />}
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* Mobile menu drawer */}
      <AnimatePresence>
        {menuOpen && (
          <>
            {/* Backdrop overlay */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ type: 'tween', duration: 0.2 }}
              className="fixed inset-0 z-30 bg-black/50 md:hidden"
              onClick={() => setMenuOpen(false)}
            />
            {/* Mobile menu drawer */}
            <motion.div
              initial={{ y: '-100%', opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: '-100%', opacity: 0 }}
              transition={{ type: 'spring', stiffness: 300, damping: 30 }}
              className="barra-sistema fixed top-20 left-0 right-0 z-40 md:hidden bg-gradient-to-b from-primary to-secondary overflow-hidden shadow-lg"
            >
              <nav className="flex flex-col items-center space-y-4 py-6">
                {navLinks
                  .filter((l) => l.show)
                  .map(({ to, label, prefijos }) => (
                    <NavLink
                      key={to}
                      to={to}
                      className={({ isActive }) =>
                        `px-5 py-1.5 rounded-full text-lg font-medium transition ` +
                        (isActive || esSeccionActiva(prefijos)
                          ? 'bg-white text-primary font-semibold shadow-sm'
                          : 'text-white/85 hover:text-white hover:bg-white/15')
                      }
                      onClick={() => setMenuOpen(false)}
                    >
                      {label}
                    </NavLink>
                  ))}
              </nav>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      <LoginModal
        isOpen={loginAbierto}
        onClose={() => setLoginAbierto(false)}
      />
    </>
  );
}
