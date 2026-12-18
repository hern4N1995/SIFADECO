import React, { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';

/**
 * ModalAccessible.jsx
 * Modal reutilizable accesible con overlay, z-index alto y bloqueo del fondo
 */
export default function ModalAccessible({ children, onClose }) {
  const modalRef = useRef(null);
  const contenedorRef = useRef(null);
  const overlayRef = useRef(null);
  // Elemento donde empezó el clic: si el usuario empieza a seleccionar texto
  // dentro del modal y suelta afuera, no se cierra.
  const inicioClicRef = useRef(null);

  // Zonas "afuera" del contenido: el overlay y los contenedores que lo centran
  // (ocupan todo el ancho aunque el recuadro visible sea más angosto).
  const esFuera = (el) =>
    el === overlayRef.current || el === contenedorRef.current || el === modalRef.current;

  const handleMouseDown = (e) => {
    inicioClicRef.current = e.target;
  };

  const handleClickFuera = (e) => {
    if (esFuera(e.target) && esFuera(inicioClicRef.current)) onClose();
    inicioClicRef.current = null;
  };

  // Bloquear scroll del fondo mientras el modal esté abierto
  useEffect(() => {
    document.body.style.overflow = 'hidden';
    return () => (document.body.style.overflow = 'auto');
  }, []);

  // Cerrar con tecla Escape
  useEffect(() => {
    const handleKeyDown = (e) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', handleKeyDown);
    modalRef.current?.focus();
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  const modal = (
    <div
      ref={overlayRef}
      className="fixed inset-0 z-[9999] flex items-center justify-center p-3 sm:p-4 bg-black/50"
      aria-modal="true"
      role="dialog"
      onMouseDown={handleMouseDown}
      onClick={handleClickFuera}
    >
      {/* Contenedor centrado que define el ancho del modal */}
      <div ref={contenedorRef} className="relative w-full">
        {/* Contenido real: un clic dentro del recuadro no cierra.
            El scroll lo hace el propio recuadro (hijo directo), así el recorte respeta
            sus esquinas redondeadas (antes scrolleaba un contenedor recto de ancho completo). */}
        <div
          ref={modalRef}
          tabIndex={-1}
          className="focus:outline-none [&>*]:max-h-[calc(100vh-1.5rem)] sm:[&>*]:max-h-[90vh] [&>*]:overflow-y-auto"
        >
          {children}
        </div>
      </div>
    </div>
  );

  return createPortal(modal, document.body);
}
