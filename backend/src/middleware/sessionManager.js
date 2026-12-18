// Gestor simple de sesiones en memoria para controlar inactividad
const INACTIVITY_LIMIT_MS = 2 * 60 * 60 * 1000; // 2 horas
// Las sesiones vencidas se conservan un tiempo (como "vencidas") para poder
// rechazarlas; solo se borran del todo pasada la vida máxima del token (30 días).
const RETENCION_MS = 31 * 24 * 60 * 60 * 1000;
const sessions = new Map(); // key: token, value: lastSeen timestamp (ms)

function addSession(token) {
  if (!token) return;
  sessions.set(token, Date.now());
}

function touchSession(token) {
  if (!token) return;
  sessions.set(token, Date.now());
}

// 'activa' | 'vencida' | 'desconocida'
// 'desconocida' = token válido que el servidor no tiene registrado; pasa cuando el
// backend se reinició (deploy, caída, reinicio del servidor) y se perdió la memoria.
function estadoSesion(token) {
  if (!token) return 'desconocida';
  const last = sessions.get(token);
  if (!last) return 'desconocida';
  return Date.now() - last <= INACTIVITY_LIMIT_MS ? 'activa' : 'vencida';
}

function isActive(token) {
  return estadoSesion(token) === 'activa';
}

function removeSession(token) {
  if (!token) return;
  sessions.delete(token);
}

// Limpieza periódica para evitar crecimiento ilimitado
setInterval(() => {
  const now = Date.now();
  for (const [token, last] of sessions.entries()) {
    if (now - last > RETENCION_MS) {
      sessions.delete(token);
    }
  }
}, 10 * 60 * 1000); // cada 10 minutos

module.exports = {
  addSession,
  touchSession,
  isActive,
  estadoSesion,
  removeSession,
  INACTIVITY_LIMIT_MS,
};
