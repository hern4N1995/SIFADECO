import { createElement } from 'react';

/**
 * Título de página uniforme: ícono + título y, opcional, una línea de subtítulo.
 * Uso: <PageTitle icon={HiOutlineQueueList} subtitle="...">Tropas Cargadas</PageTitle>
 * "className" se usa para el margen inferior de cada vista (ej. "mb-6").
 */
export default function PageTitle({ icon, children, subtitle, className = 'mb-6' }) {
  return (
    <div className={`text-center ${className}`}>
      <h1 className="inline-flex items-center justify-center gap-2.5 text-2xl md:text-3xl font-extrabold text-slate-800 tracking-tight">
        {icon && createElement(icon, { className: 'text-green-700 flex-shrink-0', 'aria-hidden': true })}
        <span>{children}</span>
      </h1>
      {subtitle && <p className="mt-1.5 text-sm text-slate-500">{subtitle}</p>}
    </div>
  );
}
