// App.jsx
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import React, { useEffect, useState } from 'react';
import './index.css';
import Layout from './components/Layout.jsx';
import { cerrarSesionYVolver, isSessionExpired, LAST_ACTIVITY_KEY, AVISO_SESION_KEY } from './utils/auth';
import api from './services/api';
import AppNotification from './components/AppNotification.jsx';
import Sidebar from './components/Sidebar.jsx';
import Inicio from './pages/Inicio.jsx';
import Tropa from './pages/Tropa.jsx';
import DetalleTropa from './pages/DetalleTropa.jsx';
import InformeTropa from './pages/InformeTropa.jsx';
import TropasCargadas from './pages/TropasCargadas.jsx';
import FaenaPage from './pages/FaenaPage.jsx';
import DetalleFaenaPage from './pages/DetalleFaenaPage.jsx';
import FaenasRealizadasPage from './pages/FaenasRealizadasPage.jsx';
import ProvinciaAdmin from './pages/ProvinciaAdmin.jsx';
import TitularAdmin from './pages/TitularAdmin.jsx';
import AgregarUsuarioPage from './pages/AgregarUsuarioPage.jsx';
import PrivateRoute from './components/PrivateRoute.jsx';
import DepartamentoAdmin from './pages/DepartamentoAdmin.jsx';
import LocalidadAdmin from './pages/LocalidadAdmin.jsx';
import PlantaAdmin from './pages/PlantaAdmin.jsx';
import ProductorAdmin from './pages/ProductorAdmin.jsx';
import DecomisoPage from './pages/DecomisoPage.jsx';

import FaenasADecomisar from './pages/FaenasADecomisar.jsx';
import AfeccionesAdmin from './pages/AfeccionesAdmin.jsx';
import VeterinariosPage from './pages/veterinariosPage.jsx';
import TipoParteDecomisadaAdmin from './pages/tipoParteDecomisadaAdmin.jsx';
import ParteDecomisadaAdmin from './pages/ParteDecomisadaAdmin.jsx';
import EspecieAdmin from './pages/EspecieAdmin';
import CategoriaEspecieAdmin from './pages/CategoriaEspecieAdmin';
import DecomisoResumenPage from './pages/DecomisoResumenPage';
import DecomisosCargadosPage from './pages/DecomisosCargadosPage.jsx';
import PerfilPage from './pages/PerfilPage.jsx';
import InformesPage from './pages/InformesPage.jsx';
import InformeTropaPage from './pages/InformeTropaPage.jsx';
import InformeFaenaPage from './pages/InformeFaenaPage.jsx';
import InformeDecomisosPage from './pages/InformeDecomisosPage.jsx';
import PrivacyPage from './pages/PrivacyPage.jsx';
import TermsPage from './pages/TermsPage.jsx';
import TropasPendientesEliminacion from './pages/TropasPendientesEliminacion.jsx';
import AuditoriaPage from './pages/AuditoriaPage.jsx';
import CorreccionesCargaPage from './pages/CorreccionesCargaPage.jsx';

// Cada cuánto se avisa al servidor que el usuario sigue trabajando (solo si hubo actividad)
const KEEPALIVE_MS = 5 * 60 * 1000;
const MSG_INACTIVIDAD = 'Tu sesión se cerró por inactividad. Volvé a ingresar para continuar.';

function App() {
  // Aviso de por qué se cerró la sesión (se muestra una vez al volver al inicio)
  const [avisoSesion, setAvisoSesion] = useState(() => {
    if (typeof window === 'undefined') return null;
    const msg = sessionStorage.getItem(AVISO_SESION_KEY);
    if (msg) sessionStorage.removeItem(AVISO_SESION_KEY);
    return msg;
  });
  useEffect(() => {
    if (!avisoSesion) return;
    const t = setTimeout(() => setAvisoSesion(null), 10000);
    return () => clearTimeout(t);
  }, [avisoSesion]);

  // Control de sesión. Se activa siempre (no solo si había sesión al abrir la página),
  // así también funciona después de ingresar desde el modal sin recargar.
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const haySesion = () => Boolean(window.localStorage.getItem('token'));

    // Al abrir: si la sesión guardada quedó vencida, cerrarla
    if (haySesion()) {
      const lastActivityAt = Number(window.localStorage.getItem(LAST_ACTIVITY_KEY) || 0);
      if (!lastActivityAt || isSessionExpired(lastActivityAt)) {
        cerrarSesionYVolver(MSG_INACTIVIDAD);
        return;
      }
    }

    let ultimaMarca = 0;
    let ultimoKeepalive = Date.now();
    const markActivity = () => {
      if (!haySesion()) return;
      const now = Date.now();
      // Registrar actividad (como mucho una vez por segundo)
      if (now - ultimaMarca > 1000) {
        ultimaMarca = now;
        window.localStorage.setItem(LAST_ACTIVITY_KEY, String(now));
      }
      // Mantener viva la sesión del servidor mientras se trabaja en pantalla
      // (p. ej. completando un formulario largo sin guardar todavía)
      if (now - ultimoKeepalive > KEEPALIVE_MS) {
        ultimoKeepalive = now;
        api.get('/auth/keepalive', { sinCache: true }).catch(() => {
          /* si la sesión ya no es válida, api.js se encarga de cerrarla */
        });
      }
    };
    markActivity();

    const revisarInactividad = () => {
      if (!haySesion()) return;
      const lastActivityAt = Number(window.localStorage.getItem(LAST_ACTIVITY_KEY) || 0);
      if (lastActivityAt && isSessionExpired(lastActivityAt)) {
        cerrarSesionYVolver(MSG_INACTIVIDAD);
      }
    };
    const interval = window.setInterval(revisarInactividad, 30_000);

    const events = ['mousemove', 'mousedown', 'keydown', 'touchstart', 'scroll', 'click'];
    events.forEach((eventName) => window.addEventListener(eventName, markActivity, { passive: true }));

    // Otras pestañas: si en una se cierra la sesión, se cierra en todas;
    // si en otra se ingresa con otra cuenta, se recarga para no mezclar usuarios.
    const onStorage = (event) => {
      if (event.key !== 'token') return;
      if (event.oldValue && !event.newValue) {
        cerrarSesionYVolver('Se cerró la sesión. Volvé a ingresar para continuar.');
      } else if (event.newValue && event.newValue !== event.oldValue) {
        window.location.reload();
      }
    };
    window.addEventListener('storage', onStorage);

    return () => {
      window.clearInterval(interval);
      events.forEach((eventName) => window.removeEventListener(eventName, markActivity));
      window.removeEventListener('storage', onStorage);
    };
  }, []);

  return (
    <BrowserRouter>
      <AppNotification
        show={Boolean(avisoSesion)}
        message={avisoSesion}
        type="error"
        onClose={() => setAvisoSesion(null)}
      />
      <Routes>
        {/* Layout general con Header y Sidebar */}
        <Route element={<Layout sidebar={<Sidebar />} />}>
          <Route path="perfil" element={<PerfilPage />} />
          <Route path="/" element={<Navigate to="/inicio" replace />} />
          <Route path="inicio" element={<Inicio />} />
          <Route path="tropa" element={<Tropa />} />
          <Route path="tropas-cargadas" element={<TropasCargadas />} />
          <Route
            path="tropas-cargadas/modificar/:tropaId"
            element={<DetalleTropa />}
          />
          {/* Normalizado: usar :tropaId para que coincida con los controladores y rutas del backend */}
          <Route
            path="tropas-cargadas/resumen/:tropaId"
            element={<InformeTropa />}
          />

          {/* Decomiso y sus subrutas */}
          <Route path="decomisos">
            <Route index element={<FaenasADecomisar />} />
            <Route path="nuevo/:id_faena" element={<DecomisoPage />} />
            <Route path="detalle/:id" element={<DecomisoResumenPage />} />
            <Route path="cargados" element={<DecomisosCargadosPage />} />
          </Route>

          {/* Faena y sus subrutas */}
          <Route path="faena">
            <Route index element={<FaenaPage />} />
            <Route path="nueva/:idTropa" element={<DetalleFaenaPage />} />{' '}
            {/* modo creación */}
            <Route path=":idFaena" element={<DetalleFaenaPage />} />{' '}
            {/* modo edición */}
            <Route
              path="faenas-realizadas"
              element={<FaenasRealizadasPage />}
            />
          </Route>

          {/* Informes y sus subrutas */}
          <Route path="informes">
            <Route index element={<InformesPage />} />
            <Route path="tropa" element={<InformeTropaPage />} />
            <Route path="faena" element={<InformeFaenaPage />} />
            <Route path="decomisos" element={<InformeDecomisosPage />} />
          </Route>

          <Route
            path="admin/usuarios"
            element={
              <PrivateRoute allowedRoles={[1, 2]}>
                <AgregarUsuarioPage />
              </PrivateRoute>
            }
          />

          {/* Tropas pendientes de eliminación (solo admin - rol 1) */}
          <Route
            path="admin/tropas-pendientes-eliminacion"
            element={
              <PrivateRoute allowedRoles={[1]}>
                <TropasPendientesEliminacion />
              </PrivateRoute>
            }
          />

          {/* Auditoría general (solo superadmin - rol 4) */}
          <Route
            path="admin/auditoria"
            element={
              <PrivateRoute allowedRoles={[4]}>
                <AuditoriaPage />
              </PrivateRoute>
            }
          />

          {/* Correcciones de carga (solo superadmin - rol 4) */}
          <Route
            path="admin/correcciones"
            element={
              <PrivateRoute allowedRoles={[4]}>
                <CorreccionesCargaPage />
              </PrivateRoute>
            }
          />

          {/*Veterinarios*/}
          <Route
            path="admin/veterinarios"
            element={
              <PrivateRoute allowedRoles={[1, 2]}>
                <VeterinariosPage />
              </PrivateRoute>
            }
          />

          <Route
            path="admin/provincias"
            element={
              <PrivateRoute allowedRoles={[1, 2]}>
                <ProvinciaAdmin />
              </PrivateRoute>
            }
          />
          <Route
            path="admin/departamentos"
            element={
              <PrivateRoute allowedRoles={[1, 2]}>
                <DepartamentoAdmin />
              </PrivateRoute>
            }
          />
          <Route
            path="admin/localidades"
            element={
              <PrivateRoute allowedRoles={[1, 2]}>
                <LocalidadAdmin />
              </PrivateRoute>
            }
          />
          <Route
            path="admin/titulares"
            element={
              <PrivateRoute allowedRoles={[1, 2]}>
                <TitularAdmin />
              </PrivateRoute>
            }
          />
          <Route
            path="admin/plantas"
            element={
              <PrivateRoute allowedRoles={[1, 2]}>
                <PlantaAdmin />
              </PrivateRoute>
            }
          />
          <Route
            path="admin/productores"
            element={
              <PrivateRoute allowedRoles={[1, 2]}>
                <ProductorAdmin />
              </PrivateRoute>
            }
          />
          <Route
            path="admin/afecciones"
            element={
              <PrivateRoute allowedRoles={[1, 2]}>
                <AfeccionesAdmin />
              </PrivateRoute>
            }
          />

          <Route
            path="admin/partes-decomisadas"
            element={
              <PrivateRoute allowedRoles={[1, 2]}>
                <ParteDecomisadaAdmin />
              </PrivateRoute>
            }
          />

          <Route
            path="admin/tipos-parte-decomisada"
            element={
              <PrivateRoute allowedRoles={[1, 2]}>
                <TipoParteDecomisadaAdmin />
              </PrivateRoute>
            }
          />

          <Route
            path="admin/especies"
            element={
              <PrivateRoute allowedRoles={[1, 2]}>
                <EspecieAdmin />
              </PrivateRoute>
            }
          />

          <Route
            path="admin/categorias-especie"
            element={
              <PrivateRoute allowedRoles={[1, 2]}>
                <CategoriaEspecieAdmin />
              </PrivateRoute>
            }
          />

          {/* Páginas legales */}
          <Route path="/privacy" element={<PrivacyPage />} />
          <Route path="/terms" element={<TermsPage />} />

          {/* Fallback 404 */}
          <Route
            path="*"
            element={
              <h2 className="p-6 text-red-600">404 – Página no encontrada</h2>
            }
          />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}

export default App;
