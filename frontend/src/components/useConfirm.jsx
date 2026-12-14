import React, { useCallback, useRef, useState } from 'react';
import ConfirmDialog from './ConfirmDialog';

/**
 * Hook para usar ConfirmDialog como window.confirm, pero con await:
 *   const [confirmar, dialogoConfirmacion] = useConfirm();
 *   if (!(await confirmar('¿Eliminar?'))) return;
 *   ...
 *   return <>{dialogoConfirmacion} ...</>;
 */
export function useConfirm() {
  const [estado, setEstado] = useState({ open: false, message: '', opciones: {} });
  const resolverRef = useRef(null);

  const confirmar = useCallback((message, opciones = {}) => {
    return new Promise((resolve) => {
      resolverRef.current = resolve;
      setEstado({ open: true, message, opciones });
    });
  }, []);

  const cerrar = (respuesta) => {
    setEstado((s) => ({ ...s, open: false }));
    resolverRef.current?.(respuesta);
    resolverRef.current = null;
  };

  const dialogo = (
    <ConfirmDialog
      open={estado.open}
      message={estado.message}
      title={estado.opciones.title ?? 'Confirmar eliminación'}
      confirmText={estado.opciones.confirmText ?? 'Eliminar'}
      danger={estado.opciones.danger ?? true}
      onConfirm={() => cerrar(true)}
      onCancel={() => cerrar(false)}
    />
  );

  return [confirmar, dialogo];
}
