import React from 'react';
import { HiOutlineExclamationTriangle, HiOutlineQuestionMarkCircle } from 'react-icons/hi2';
import { sinEmojiInicial } from '../utils/textoVisible';

/**
 * Ventana de confirmación con el estilo del sistema (reemplaza a window.confirm).
 * Mismo diseño que la confirmación de eliminar de Usuarios / Afecciones.
 */
export default function ConfirmDialog({
  open,
  title = 'Confirmar',
  message,
  confirmText = 'Eliminar',
  cancelText = 'Cancelar',
  danger = true,
  onConfirm,
  onCancel,
}) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-3" role="dialog" aria-modal="true">
      <div className="absolute inset-0 bg-black/40" onClick={onCancel} />
      <div className="relative bg-white rounded-xl shadow-xl w-full max-w-md p-6 z-10">
        <div className="flex items-start gap-4 mb-6">
          <div
            className={`flex-shrink-0 flex items-center justify-center w-11 h-11 rounded-full ${
              danger ? 'bg-red-100 text-red-600' : 'bg-green-100 text-green-700'
            }`}
            aria-hidden="true"
          >
            {danger ? <HiOutlineExclamationTriangle size={22} /> : <HiOutlineQuestionMarkCircle size={22} />}
          </div>
          <div className="min-w-0">
            <h3 className="text-lg font-semibold text-gray-800 mb-1">{title}</h3>
            <div className="text-sm text-gray-600">{sinEmojiInicial(message)}</div>
          </div>
        </div>
        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={onCancel}
            className="px-4 py-2 border border-gray-300 rounded-lg text-gray-700 hover:bg-gray-50 transition"
          >
            {cancelText}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            autoFocus
            className={`px-4 py-2 text-white rounded-lg transition ${
              danger ? 'bg-red-600 hover:bg-red-700' : 'bg-green-600 hover:bg-green-700'
            }`}
          >
            {confirmText}
          </button>
        </div>
      </div>
    </div>
  );
}
