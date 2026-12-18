// src/pages/CorreccionesCargaPage.jsx
// Corrección de errores de carga (ej: "el decomiso era otra afección").
// Solo superadmin (rol 4). Cada cambio queda registrado con su motivo.
import { useEffect, useState } from 'react';
import api from '../services/api.js';
import AppNotification from '../components/AppNotification';
import EditorCorreccionGenerica from '../components/EditorCorreccionGenerica.jsx';
import { HiOutlinePencilSquare } from 'react-icons/hi2';

const TIPOS = [
  { clave: 'decomisos', titulo: 'Decomisos' },
  { clave: 'tropa', titulo: 'Tropa' },
  { clave: 'faena', titulo: 'Faena' },
  { clave: 'productor', titulo: 'Productor' },
  { clave: 'departamento', titulo: 'Departamento' },
  { clave: 'planta', titulo: 'Planta' },
  { clave: 'titular_faena', titulo: 'Titular de faena' },
  { clave: 'veterinario', titulo: 'Veterinario' },
];

const MOTIVO_MIN = 10;

// Estilos compartidos (mismo formato que el resto de las vistas de administración)
const labelClass = 'mb-2 font-semibold text-gray-700 text-sm';
const inputClass =
  'w-full border-2 border-gray-200 rounded-lg px-4 py-3 text-sm bg-gray-50 transition-all duration-200 focus:border-green-500 focus:ring-4 focus:ring-green-100 focus:outline-none hover:border-green-300';
const cardTabla = 'bg-white rounded-xl shadow-xl border border-gray-100 overflow-x-auto';
const theadClass = 'bg-green-700 text-white uppercase tracking-wider text-xs';
const thClass = 'px-4 py-3 text-left font-semibold';
const tdClass = 'px-4 py-3';

const formatearFecha = (valor) => {
  if (!valor) return '—';
  const d = new Date(valor);
  return Number.isNaN(d.getTime()) ? String(valor) : d.toLocaleString('es-AR');
};

const formatearSoloFecha = (valor) => {
  if (!valor) return '—';
  const d = new Date(valor);
  return Number.isNaN(d.getTime()) ? String(valor) : d.toLocaleDateString('es-AR');
};

const nombreUsuario = (h) => {
  const nombre = [h.nombre, h.apellido].filter(Boolean).join(' ');
  return nombre || h.email || '—';
};

const formularioDesde = (detalle) => ({
  id_parte_decomisada: String(detalle.id_parte_decomisada ?? ''),
  id_afeccion: String(detalle.id_afeccion ?? ''),
  cantidad: detalle.cantidad ?? '',
  animales_afectados: detalle.animales_afectados ?? '',
  peso_kg: detalle.peso_kg ?? '',
  destino_decomiso: detalle.destino_decomiso ?? '',
  observaciones: detalle.observaciones ?? '',
  motivo: '',
});

export default function CorreccionesCargaPage() {
  const [busqueda, setBusqueda] = useState('');
  const [resultados, setResultados] = useState([]);
  const [buscando, setBuscando] = useState(false);

  const [datosBase, setDatosBase] = useState({ partes: [], afecciones: [] });
  const [seleccionado, setSeleccionado] = useState(null); // respuesta de GET /correcciones/decomisos/:id
  const [cargando, setCargando] = useState(false);

  const [editandoId, setEditandoId] = useState(null);
  const [form, setForm] = useState(null);
  const [guardando, setGuardando] = useState(false);
  const [mensaje, setMensaje] = useState(null); // { tipo: 'ok' | 'error', texto }

  useEffect(() => {
    if (mensaje?.tipo !== 'ok') return;
    const t = setTimeout(() => setMensaje(null), 3500);
    return () => clearTimeout(t);
  }, [mensaje]);
  const [entidadSel, setEntidadSel] = useState('decomisos');

  useEffect(() => {
    api
      .get('/decomisos/datos-base')
      .then(({ data }) => setDatosBase({ partes: data.partes || [], afecciones: data.afecciones || [] }))
      .catch((err) => {
        console.error('[Correcciones] Error al cargar datos base:', err);
        setMensaje({ tipo: 'error', texto: 'No se pudieron cargar partes y afecciones' });
      });
  }, []);

  const buscar = async (e) => {
    e.preventDefault();
    const q = busqueda.trim();
    if (!q) return;
    try {
      setBuscando(true);
      const { data } = await api.get('/correcciones/decomisos', { params: { q } });
      setResultados(Array.isArray(data) ? data : []);
    } catch (err) {
      setMensaje({ tipo: 'error', texto: err.response?.data?.message || 'Error al buscar' });
    } finally {
      setBuscando(false);
    }
  };

  const abrirDecomiso = async (idDecomiso) => {
    try {
      setCargando(true);
      setMensaje(null);
      setEditandoId(null);
      const { data } = await api.get(`/correcciones/decomisos/${idDecomiso}`);
      setSeleccionado(data);
    } catch (err) {
      setMensaje({ tipo: 'error', texto: err.response?.data?.message || 'No se pudo abrir el decomiso' });
    } finally {
      setCargando(false);
    }
  };

  const recargarSeleccionado = async () => {
    if (!seleccionado) return;
    await abrirDecomiso(seleccionado.decomiso.id_decomiso);
  };

  const iniciarEdicion = (detalle) => {
    setMensaje(null);
    setEditandoId(detalle.id_decomiso_detalle);
    setForm(formularioDesde(detalle));
  };

  const guardar = async (detalle) => {
    if (form.motivo.trim().length < MOTIVO_MIN) {
      setMensaje({ tipo: 'error', texto: `Indicá el motivo (mínimo ${MOTIVO_MIN} caracteres)` });
      return;
    }

    const body = {
      motivo: form.motivo.trim(),
      id_parte_decomisada: Number(form.id_parte_decomisada),
      id_afeccion: Number(form.id_afeccion),
      cantidad: form.cantidad === '' ? null : form.cantidad,
      animales_afectados: form.animales_afectados === '' ? null : form.animales_afectados,
      peso_kg: form.peso_kg === '' ? null : form.peso_kg,
      destino_decomiso: form.destino_decomiso,
      observaciones: form.observaciones,
    };

    try {
      setGuardando(true);
      const { data } = await api.put(`/correcciones/decomiso-detalle/${detalle.id_decomiso_detalle}`, body);
      setMensaje({ tipo: 'ok', texto: `Corrección guardada (${data.campos_corregidos.length} campo/s modificado/s)` });
      setEditandoId(null);
      await recargarSeleccionado();
    } catch (err) {
      setMensaje({ tipo: 'error', texto: err.response?.data?.message || 'No se pudo guardar la corrección' });
    } finally {
      setGuardando(false);
    }
  };

  const campoInput = (label, name, type = 'text') => (
    <div className="flex flex-col">
      <label className={labelClass}>{label}</label>
      <input
        type={type}
        step={type === 'number' ? 'any' : undefined}
        value={form[name]}
        onChange={(e) => setForm({ ...form, [name]: e.target.value })}
        className={inputClass}
      />
    </div>
  );

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100 px-4 sm:py-8 py-6">
      <div className="max-w-7xl mx-auto space-y-6">
        <div className="text-center">
          <h1 className="inline-flex items-center gap-2 text-2xl md:text-3xl font-extrabold text-gray-800 drop-shadow">
            <HiOutlinePencilSquare className="text-green-700" aria-hidden="true" />
            Correcciones de carga
          </h1>
          <p className="text-sm text-gray-500 mt-2 max-w-3xl mx-auto">
            Corregí errores de datos ya cargados. Cada cambio queda registrado con su motivo y no puede borrarse.
          </p>
        </div>

        <div className="bg-white rounded-xl shadow-xl border border-gray-100 p-4 sm:p-6">
          <div className="flex flex-col sm:max-w-sm">
            <label className={labelClass}>Tipo de registro</label>
            <select
              value={entidadSel}
              onChange={(e) => setEntidadSel(e.target.value)}
              className={inputClass}
            >
              {TIPOS.map((t) => (
                <option key={t.clave} value={t.clave}>
                  {t.titulo}
                </option>
              ))}
            </select>
          </div>
        </div>

        {entidadSel !== 'decomisos' ? (
          <EditorCorreccionGenerica key={entidadSel} clave={entidadSel} />
        ) : (
          <>
            <AppNotification
              show={Boolean(mensaje)}
              message={mensaje?.texto}
              type={mensaje?.tipo === 'ok' ? 'success' : 'error'}
              onClose={() => setMensaje(null)}
            />

            <form
              onSubmit={buscar}
              className="bg-white rounded-xl shadow-xl border border-gray-100 p-4 sm:p-6 flex flex-col sm:flex-row gap-3 sm:items-end"
            >
              <div className="flex flex-col flex-1">
                <label className={labelClass}>Buscar decomiso</label>
                <input
                  type="text"
                  value={busqueda}
                  onChange={(e) => setBusqueda(e.target.value)}
                  placeholder="N° de tropa, DTe/DTu o ID de decomiso"
                  className={inputClass}
                />
              </div>
              <button
                type="submit"
                disabled={buscando}
                className="px-6 py-3 rounded-lg font-semibold transition shadow bg-green-600 text-white hover:bg-green-700 disabled:opacity-50"
              >
                {buscando ? 'Buscando...' : 'Buscar'}
              </button>
            </form>

            {resultados.length > 0 && (
              <div className={cardTabla}>
                <table className="min-w-full text-sm text-gray-700">
                  <thead className={theadClass}>
                    <tr>
                      <th className={thClass}>ID decomiso</th>
                      <th className={thClass}>Fecha decomiso</th>
                      <th className={thClass}>N° tropa</th>
                      <th className={thClass}>DTe/DTu</th>
                      <th className={thClass}>Fecha faena</th>
                      <th className={`${thClass} text-center`}>Acciones</th>
                    </tr>
                  </thead>
                  <tbody className="bg-white divide-y divide-gray-200">
                    {resultados.map((r) => (
                      <tr key={r.id_decomiso} className="hover:bg-green-50 transition-colors">
                        <td className={tdClass}>{r.id_decomiso}</td>
                        <td className={tdClass}>{formatearSoloFecha(r.fecha_decomiso)}</td>
                        <td className={`${tdClass} font-semibold text-green-800`}>{r.n_tropa}</td>
                        <td className={tdClass}>{r.dte_dtu}</td>
                        <td className={tdClass}>{formatearSoloFecha(r.fecha_faena)}</td>
                        <td className={`${tdClass} text-center`}>
                          <button
                            type="button"
                            onClick={() => abrirDecomiso(r.id_decomiso)}
                            className="px-3 py-1.5 rounded-md text-sm font-medium bg-blue-50 text-blue-700 hover:bg-blue-100 transition"
                          >
                            Abrir
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {cargando && (
              <div className="flex items-center justify-center gap-2 py-6 text-gray-500">
                <span className="animate-spin rounded-full h-5 w-5 border-b-2 border-green-700" />
                Cargando decomiso...
              </div>
            )}

            {seleccionado && !cargando && (
              <>
                <div className="bg-white rounded-xl shadow-xl border border-gray-100 p-4 sm:p-6 grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
                  <div>
                    <span className="text-xs uppercase tracking-wide text-gray-500">Decomiso</span>
                    <div className="font-semibold text-gray-800">#{seleccionado.decomiso.id_decomiso}</div>
                  </div>
                  <div>
                    <span className="text-xs uppercase tracking-wide text-gray-500">Fecha decomiso</span>
                    <div className="font-semibold text-gray-800">{formatearSoloFecha(seleccionado.decomiso.fecha_decomiso)}</div>
                  </div>
                  <div>
                    <span className="text-xs uppercase tracking-wide text-gray-500">N° tropa</span>
                    <div className="font-semibold text-green-800">{seleccionado.decomiso.n_tropa}</div>
                  </div>
                  <div>
                    <span className="text-xs uppercase tracking-wide text-gray-500">DTe/DTu</span>
                    <div className="font-semibold text-gray-800">{seleccionado.decomiso.dte_dtu}</div>
                  </div>
                </div>

                <div className={cardTabla}>
                  <table className="min-w-full text-sm text-gray-700">
                    <thead className={theadClass}>
                      <tr>
                        <th className={thClass}>Parte</th>
                        <th className={thClass}>Afección</th>
                        <th className={thClass}>Cantidad</th>
                        <th className={thClass}>Animales</th>
                        <th className={thClass}>Peso (kg)</th>
                        <th className={thClass}>Destino</th>
                        <th className={thClass}>Observaciones</th>
                        <th className={`${thClass} text-center`}>Acciones</th>
                      </tr>
                    </thead>
                    <tbody className="bg-white divide-y divide-gray-200">
                      {seleccionado.detalles.map((d) => (
                        <tr
                          key={d.id_decomiso_detalle}
                          className={`align-top transition-colors ${
                            editandoId === d.id_decomiso_detalle ? 'bg-amber-50' : 'hover:bg-green-50'
                          }`}
                        >
                          <td className={tdClass}>{d.nombre_parte}</td>
                          <td className={`${tdClass} font-semibold`}>{d.afeccion}</td>
                          <td className={tdClass}>{d.cantidad}</td>
                          <td className={tdClass}>{d.animales_afectados}</td>
                          <td className={tdClass}>{d.peso_kg}</td>
                          <td className={tdClass}>{d.destino_decomiso || '—'}</td>
                          <td className={tdClass}>{d.observaciones || '—'}</td>
                          <td className={`${tdClass} text-center`}>
                            <button
                              type="button"
                              onClick={() => iniciarEdicion(d)}
                              className="px-3 py-1.5 rounded-md text-sm font-medium bg-amber-50 text-amber-700 hover:bg-amber-100 transition whitespace-nowrap"
                            >
                              Corregir
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {editandoId !== null && form && (
                  <div className="bg-white rounded-xl shadow-xl border-2 border-amber-300 p-4 sm:p-6">
                    <h2 className="text-lg font-bold text-gray-800 mb-4">
                      Corregir detalle #{editandoId}
                    </h2>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
                      <div className="flex flex-col">
                        <label className={labelClass}>Parte decomisada</label>
                        <select
                          value={form.id_parte_decomisada}
                          onChange={(e) => setForm({ ...form, id_parte_decomisada: e.target.value })}
                          className={inputClass}
                        >
                          {datosBase.partes.map((p) => (
                            <option key={p.id_parte_decomisada} value={p.id_parte_decomisada}>
                              {p.nombre_parte}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="flex flex-col">
                        <label className={labelClass}>Afección</label>
                        <select
                          value={form.id_afeccion}
                          onChange={(e) => setForm({ ...form, id_afeccion: e.target.value })}
                          className={inputClass}
                        >
                          {datosBase.afecciones.map((a) => (
                            <option key={a.id_afeccion} value={a.id_afeccion}>
                              {a.descripcion} ({a.especie})
                            </option>
                          ))}
                        </select>
                      </div>
                      {campoInput('Cantidad', 'cantidad', 'number')}
                      {campoInput('Animales afectados', 'animales_afectados', 'number')}
                      {campoInput('Peso (kg)', 'peso_kg', 'number')}
                      {campoInput('Destino', 'destino_decomiso')}
                      <div className="md:col-span-2">{campoInput('Observaciones', 'observaciones')}</div>
                    </div>

                    <label className={labelClass}>
                      Motivo de la corrección <span className="text-red-600">*</span>
                    </label>
                    <textarea
                      value={form.motivo}
                      onChange={(e) => setForm({ ...form, motivo: e.target.value })}
                      rows={2}
                      maxLength={1000}
                      placeholder="Ej: el decomiso fue cargado con la afección equivocada; se confirmó con el registro de faena"
                      className={`${inputClass} mb-1`}
                    />
                    <p className={`text-xs mb-4 ${form.motivo.trim().length >= MOTIVO_MIN ? 'text-gray-500' : 'text-red-600'}`}>
                      Mínimo {MOTIVO_MIN} caracteres ({form.motivo.trim().length}/{MOTIVO_MIN})
                    </p>

                    <div className="flex gap-3 justify-end">
                      <button
                        type="button"
                        onClick={() => setEditandoId(null)}
                        disabled={guardando}
                        className="px-4 py-2.5 rounded-lg font-semibold bg-slate-100 text-slate-700 hover:bg-slate-200 transition"
                      >
                        Cancelar
                      </button>
                      <button
                        type="button"
                        disabled={guardando || form.motivo.trim().length < MOTIVO_MIN}
                        onClick={() =>
                          guardar(seleccionado.detalles.find((d) => d.id_decomiso_detalle === editandoId))
                        }
                        className="px-4 py-2.5 rounded-lg font-semibold shadow bg-green-600 text-white hover:bg-green-700 transition disabled:opacity-50"
                      >
                        {guardando ? 'Guardando...' : 'Guardar corrección'}
                      </button>
                    </div>
                  </div>
                )}

                <h2 className="text-lg font-bold text-gray-800">Historial de correcciones</h2>
                <div className={cardTabla}>
                  <table className="min-w-full text-sm text-gray-700">
                    <thead className={theadClass}>
                      <tr>
                        <th className={thClass}>Fecha</th>
                        <th className={thClass}>Usuario</th>
                        <th className={thClass}>Campo</th>
                        <th className={thClass}>Antes</th>
                        <th className={thClass}>Después</th>
                        <th className={thClass}>Motivo</th>
                      </tr>
                    </thead>
                    <tbody className="bg-white divide-y divide-gray-200">
                      {seleccionado.historial.length === 0 && (
                        <tr>
                          <td colSpan={6} className="px-4 py-8 text-center text-gray-500">
                            Este decomiso no tiene correcciones.
                          </td>
                        </tr>
                      )}
                      {seleccionado.historial.map((h) => (
                        <tr key={h.id_correccion} className="align-top hover:bg-green-50 transition-colors">
                          <td className={`${tdClass} whitespace-nowrap`}>{formatearFecha(h.fecha)}</td>
                          <td className={tdClass}>{nombreUsuario(h)}</td>
                          <td className={`${tdClass} font-semibold`}>{h.campo}</td>
                          <td className={`${tdClass} break-all text-red-700`}>{h.valor_antes ?? '—'}</td>
                          <td className={`${tdClass} break-all text-green-800`}>{h.valor_despues ?? '—'}</td>
                          <td className={tdClass}>{h.motivo}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </>
        )}
      </div>
    </div>
  );
}
