import { getResponseCache } from '../services/cache';

export const INACTIVITY_LIMIT_MS = 2 * 60 * 60 * 1000;
export const LAST_ACTIVITY_KEY = 'lastActivityAt';
// Motivo del cierre de sesión, para mostrarlo al volver al inicio
export const AVISO_SESION_KEY = 'avisoSesionCerrada';

export function clearAuthStorage() {
  if (typeof window === 'undefined') return;

  localStorage.removeItem('token');
  localStorage.removeItem('user');
  localStorage.removeItem('csrfToken');
  localStorage.removeItem('csrfTokenExpiry');
  localStorage.removeItem(LAST_ACTIVITY_KEY);
  // Vaciar las respuestas guardadas para que no se sigan viendo datos sin sesión
  try {
    getResponseCache().invalidate('*');
  } catch {
    /* sin caché inicializada */
  }
}

// Cierra la sesión en esta pestaña y vuelve al inicio mostrando el motivo.
// Usa recarga completa para que ninguna pantalla quede a medio funcionar.
let cerrandoSesion = false;
export function cerrarSesionYVolver(motivo) {
  if (typeof window === 'undefined' || cerrandoSesion) return;
  cerrandoSesion = true;
  clearAuthStorage();
  if (motivo) sessionStorage.setItem(AVISO_SESION_KEY, motivo);
  window.location.href = '/inicio';
}

export function isSessionExpired(lastActivityAt, now = Date.now()) {
  return now - lastActivityAt > INACTIVITY_LIMIT_MS;
}

export function getTimeUntilExpiry(lastActivityAt, now = Date.now()) {
  return Math.max(INACTIVITY_LIMIT_MS - (now - lastActivityAt), 0);
}
