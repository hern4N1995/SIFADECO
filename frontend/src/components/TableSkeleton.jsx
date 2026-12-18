/**
 * Indicador de carga con la forma de una tabla (bloques grises animados).
 * En pantallas chicas se muestra como tarjetas, igual que las listas en mobile.
 * Uso: {loading ? <TableSkeleton rows={6} columns={8} label="Cargando tropas..." /> : ...}
 */
export default function TableSkeleton({ rows = 6, columns = 7, label = 'Cargando...' }) {
  const filas = Array.from({ length: rows });
  const columnas = Array.from({ length: columns });

  return (
    <div role="status" aria-live="polite" className="w-full">
      <span className="sr-only">{label}</span>

      {/* Desktop / tablet: tabla */}
      <div className="hidden sm:block bg-white rounded-xl shadow-lg ring-1 ring-slate-200 overflow-hidden">
        <div className="bg-green-700/90 px-4 py-3 flex gap-4">
          {columnas.map((_, i) => (
            <div key={i} className="h-3 flex-1 rounded bg-white/30" />
          ))}
        </div>
        <div className="divide-y divide-slate-100 animate-pulse">
          {filas.map((_, r) => (
            <div key={r} className="px-4 py-3.5 flex gap-4">
              {columnas.map((_, c) => (
                <div
                  key={c}
                  className="h-3 flex-1 rounded bg-slate-200"
                  style={{ opacity: 1 - ((r + c) % 3) * 0.2 }}
                />
              ))}
            </div>
          ))}
        </div>
      </div>

      {/* Mobile: tarjetas */}
      <div className="sm:hidden space-y-3 animate-pulse">
        {Array.from({ length: Math.min(rows, 4) }).map((_, i) => (
          <div key={i} className="bg-white rounded-xl shadow ring-1 ring-slate-200 p-4 space-y-3">
            <div className="flex justify-between">
              <div className="h-3 w-24 rounded bg-slate-200" />
              <div className="h-3 w-16 rounded bg-slate-200" />
            </div>
            <div className="h-3 w-3/4 rounded bg-slate-200" />
            <div className="h-3 w-1/2 rounded bg-slate-200" />
            <div className="h-3 w-2/3 rounded bg-slate-200" />
          </div>
        ))}
      </div>

      <p className="mt-3 text-center text-sm text-slate-500">{label}</p>
    </div>
  );
}
