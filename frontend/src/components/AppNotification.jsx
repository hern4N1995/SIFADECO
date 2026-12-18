import React, { useRef } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import {
  HiCheckCircle,
  HiExclamationTriangle,
  HiInformationCircle,
  HiXCircle,
  HiXMark,
} from 'react-icons/hi2';
import { sinEmojiInicial } from '../utils/textoVisible';

// Aviso flotante del sistema (éxito / error / advertencia / info).
// Misma API que antes: show, message, type, onClose, successTitle, errorTitle.
// Aparece debajo del encabezado, centrado arriba, con animación.

const MotionDiv = motion.div;

const VARIANTES = {
  success: {
    Icono: HiCheckCircle,
    barra: 'bg-green-600',
    icono: 'text-green-600 bg-green-50 ring-green-100',
    titulo: 'text-green-800',
  },
  error: {
    Icono: HiXCircle,
    barra: 'bg-red-600',
    icono: 'text-red-600 bg-red-50 ring-red-100',
    titulo: 'text-red-800',
  },
  warning: {
    Icono: HiExclamationTriangle,
    barra: 'bg-amber-500',
    icono: 'text-amber-600 bg-amber-50 ring-amber-100',
    titulo: 'text-amber-800',
  },
  info: {
    Icono: HiInformationCircle,
    barra: 'bg-blue-600',
    icono: 'text-blue-600 bg-blue-50 ring-blue-100',
    titulo: 'text-blue-800',
  },
};

// Corrige títulos que llegan sin tilde desde algunas pantallas
const conTilde = (t) => (t === 'Atencion' ? 'Atención' : t);

export default function AppNotification({
  show,
  message,
  type = 'success',
  onClose,
  successTitle = 'Listo',
  errorTitle = 'Atención',
}) {
  const reducirMovimiento = useReducedMotion();
  const visible = Boolean(show && message);

  // Conservar el último contenido para que la animación de salida no quede vacía
  // (varias pantallas borran el mensaje al mismo tiempo que lo ocultan)
  const ultimo = useRef({ message: '', type: 'success' });
  if (visible) ultimo.current = { message, type };
  const actual = visible ? { message, type } : ultimo.current;

  const clave = actual.type === 'danger' ? 'error' : actual.type;
  const v = VARIANTES[clave] || VARIANTES.success;
  const esError = clave === 'error';
  const titulo =
    clave === 'success' ? successTitle : clave === 'error' ? conTilde(errorTitle) : clave === 'warning' ? 'Atención' : 'Aviso';
  const { Icono } = v;

  const desplazamiento = reducirMovimiento ? 0 : -12;

  return (
    <div
      className="pointer-events-none fixed z-[70] inset-x-3 top-[5.5rem] flex justify-center sm:top-24"
      aria-live={esError ? 'assertive' : 'polite'}
    >
      <AnimatePresence>
        {visible && (
          <MotionDiv
            key="aviso"
            initial={{ opacity: 0, y: desplazamiento, scale: reducirMovimiento ? 1 : 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: desplazamiento, scale: reducirMovimiento ? 1 : 0.98 }}
            transition={{ duration: 0.2, ease: 'easeOut' }}
            role={esError ? 'alert' : 'status'}
            className="pointer-events-auto relative w-full max-w-md overflow-hidden rounded-xl bg-white shadow-xl ring-1 ring-slate-200"
          >
            {/* Barra de color a la izquierda según el tipo */}
            <span className={`absolute inset-y-0 left-0 w-1.5 ${v.barra}`} aria-hidden="true" />

            <div className="flex items-start gap-3 py-3.5 pl-5 pr-3">
              <span
                className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full ring-4 ${v.icono}`}
                aria-hidden="true"
              >
                <Icono size={22} />
              </span>

              <div className="min-w-0 flex-1 pt-0.5">
                <p className={`text-sm font-semibold leading-tight ${v.titulo}`}>{titulo}</p>
                <p className="mt-0.5 text-sm leading-snug text-slate-600 break-words">
                  {sinEmojiInicial(actual.message)}
                </p>
              </div>

              {onClose && (
                <button
                  type="button"
                  onClick={onClose}
                  className="shrink-0 rounded-md p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600 focus:outline-none focus-visible:ring-2 focus-visible:ring-green-600"
                  aria-label="Cerrar aviso"
                  title="Cerrar"
                >
                  <HiXMark size={18} aria-hidden="true" />
                </button>
              )}
            </div>
          </MotionDiv>
        )}
      </AnimatePresence>
    </div>
  );
}
