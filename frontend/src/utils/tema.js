// Tema visual (claro / oscuro). Se guarda en el navegador y se aplica como
// clase "modo-oscuro" en <html>; los colores oscuros están en styles/modo-oscuro.css.
// index.html aplica la clase antes de que cargue React para evitar un destello claro.

export const TEMA_KEY = 'tema';
const CLASE = 'modo-oscuro';

export function esModoOscuro() {
  if (typeof document === 'undefined') return false;
  return document.documentElement.classList.contains(CLASE);
}

export function aplicarModoOscuro(activo) {
  if (typeof document === 'undefined') return;
  document.documentElement.classList.toggle(CLASE, Boolean(activo));
  try {
    localStorage.setItem(TEMA_KEY, activo ? 'oscuro' : 'claro');
  } catch {
    /* almacenamiento no disponible */
  }
  // Avisar a los componentes que dependan del tema
  window.dispatchEvent(new CustomEvent('tema-cambiado', { detail: { oscuro: Boolean(activo) } }));
}
