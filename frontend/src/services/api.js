// src/services/api.js
import axios from 'axios';
import { getResponseCache, getRequestDeduplicator } from './cache';
import { cerrarSesionYVolver } from '../utils/auth';

// Respuestas del backend que significan "no hay sesión válida".
// (Ojo: 'Credenciales inválidas' y 'Contraseña actual incorrecta' también son 401
// pero NO son cierre de sesión, por eso se listan los mensajes exactos.)
function esRechazoDeSesion(status, data) {
  const msg = data?.message || data?.error;
  if (status === 401) {
    return ['Sesión cerrada por inactividad', 'Token no proporcionado', 'Token inválido o expirado', 'No autenticado'].includes(msg);
  }
  if (status === 403) return msg === 'Token inválido o expirado';
  return false;
}

/**
 * Determina la base del API en RUNTIME:
 * - Si el hostname es sifadeco.vercel.app → usa backend remoto (onrender.com)
 * - Si es test.sifadeco.gob.ar → usa backend en test
 * - Si es localhost o 127.0.0.1 → usa /api relativo
 * - Fallback: /api
 */
function getApiBase() {
  if (typeof window !== 'undefined') {
    const hostname = window.location.hostname;

    // Vercel: siempre usar backend remoto
    if (hostname === 'sifadeco.vercel.app') {
      console.log('[API] Detectado Vercel, usando backend remoto');
      return 'https://sifadeco.onrender.com/api';
    }

    // Test: usar backend de test (REEMPLAZAR CON URL CORRECTA)
    if (hostname === 'test.sifadeco.gob.ar') {
      console.log('[API] Detectado test.sifadeco.gob.ar');
      // ⚠️ REEMPLAZA CON LA URL CORRECTA DE TU BACKEND DE TEST
      return '/api';
      // return 'http://backend-test/api'; // Alternativamente
    }

    // Localhost: usar /api relativo
    if (hostname === 'localhost' || hostname === '127.0.0.1') {
      console.log('[API] Detectado localhost, usando /api');
      return '/api';
    }
  }

  // Fallback
  console.warn('[API] Hostname no reconocido:', typeof window !== 'undefined' ? window.location.hostname : 'N/A');
  return '/api';
}

const API_BASE = getApiBase();

// Log temporal para debugging (elimina en producción)
console.log('API base (build):', API_BASE);

const api = axios.create({
  baseURL: API_BASE,
  timeout: 30000,
  headers: { 'Content-Type': 'application/json' },
  withCredentials: false,
});

api.interceptors.request.use(
  (config) => {
    try {
      // Agregar token JWT
      const token = localStorage.getItem('token');
      config.headers = config.headers || {};
      if (token) {
        config.headers.Authorization = `Bearer ${token}`;
        console.log('[API] Token agregado al header:', `Bearer ${token.substring(0, 20)}...`);
      } else {
        console.warn('[API] No hay token en localStorage para:', config.url);
      }

      // Agregar CSRF token en requests de modificación
      const method = config.method?.toUpperCase();
      if (['POST', 'PUT', 'DELETE', 'PATCH'].includes(method)) {
        const csrfToken = localStorage.getItem('csrfToken');
        if (csrfToken) {
          config.headers['X-CSRF-Token'] = csrfToken;
        } else {
          console.warn('[API] CSRF token no encontrado. Algunas operaciones pueden fallar.');
        }
      }

      // Implementar caching para GETs
      if (method === 'GET' && !config.sinCache) {
        const cache = getResponseCache();
        // Generar clave de caché incluyendo query parameters
        const cacheKey = config.params
          ? `${config.url}?${new URLSearchParams(config.params).toString()}`
          : config.url;
        const cached = cache.get(cacheKey);
        if (cached) {
          // Retornar respuesta cacheada
          return Promise.reject({
            response: { data: cached, status: 200 },
            isFromCache: true,
          });
        }
      }
    } catch (e) {
      console.error('[API] Error en request interceptor:', e);
    }
    return config;
  },
  (error) => Promise.reject(error)
);

api.interceptors.response.use(
  (response) => {
    // Guardar en caché si es GET exitoso
    if (response.config.method?.toUpperCase() === 'GET' && !response.config.sinCache) {
      // Usar la misma clave que en request interceptor
      const cacheKey = response.config.params
        ? `${response.config.url}?${new URLSearchParams(response.config.params).toString()}`
        : response.config.url;
      getResponseCache().set(cacheKey, response.data);
    }

    // Invalidar caché en operaciones de modificación
    const method = response.config.method?.toUpperCase();
    if (['POST', 'PUT', 'DELETE', 'PATCH'].includes(method)) {
      getResponseCache().invalidate('*'); // Limpiar todo el caché
    }

    return response;
  },
  (error) => {
    try {
      // Si viene del caché, retornar los datos
      if (error.isFromCache) {
        return Promise.resolve(error.response);
      }

      const status = error?.response?.status;
      const data = error?.response?.data;

      console.error(
        '[API error]',
        status,
        data ?? error.message
      );

      // Manejar errores de seguridad específicos
      // Sesión rechazada por el servidor: cerrar de verdad y volver al inicio con aviso.
      // Solo si el usuario figuraba logueado (evita redirigir a visitantes sin cuenta).
      const habiaSesion =
        Boolean(error?.config?.headers?.Authorization) ||
        Boolean(localStorage.getItem('user')) ||
        Boolean(localStorage.getItem('token'));
      if (esRechazoDeSesion(status, data) && habiaSesion) {
        console.warn('[AUTH] Sesión rechazada por el servidor. Cerrando sesión...', data);
        cerrarSesionYVolver(
          data?.message === 'Sesión cerrada por inactividad'
            ? 'Tu sesión se cerró por inactividad. Volvé a ingresar para continuar.'
            : 'Tu sesión ya no es válida. Volvé a ingresar para continuar.'
        );
      }

      if (status === 403 && data?.code === 'CSRF_INVALID') {
        console.warn('[SECURITY] CSRF token inválido. Redireccionando a login...');
        localStorage.removeItem('csrfToken');
      }

      if (status === 429 && data?.code === 'RATE_LIMIT_EXCEEDED') {
        console.warn('[SECURITY] Rate limit excedido. Demasiadas solicitudes.');
      }

      if (status === 400 && data?.code === 'VALIDATION_ERROR') {
        console.warn('[SECURITY] Error de validación de datos:', data?.details);
      }
    } catch (e) {
      console.error('[API] Error en response interceptor:', e);
    }

    return Promise.reject(error);
  }
);

export default api;
