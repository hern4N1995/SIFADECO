// Devuelve true si es un clic izquierdo sin teclas modificadoras,
// es decir, cuando la navegacion ocurre en la misma pestaña.
// Ctrl/Cmd/Shift/Alt + clic (o clic con la rueda) abren en otra pestaña/ventana.
export const isPlainLeftClick = (e) =>
  e.button === 0 && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey;

// Clic sobre una fila (o tarjeta) que abre su "Ver"/resumen.
// Devuelve false si el clic fue en un botón, link o campo de la fila,
// o si el usuario está seleccionando texto (por ej. para copiar un DTE).
export const esClicDeFila = (e) => {
  if (e.defaultPrevented) return false;
  if (e.target.closest?.('a, button, input, select, textarea, label, [role="button"]')) return false;
  const seleccion = window.getSelection?.();
  if (seleccion && seleccion.toString().trim() !== '') return false;
  return true;
};
