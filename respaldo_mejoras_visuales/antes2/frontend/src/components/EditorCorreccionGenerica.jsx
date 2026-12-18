// src/components/EditorCorreccionGenerica.jsx
// Editor de correcciones para cualquier entidad registrada en el backend
// (tropa, faena, productor, departamento, planta, titular de faena, veterinario).
// Los campos y desplegables vienen del backend. Solo superadmin.
import { useEffect, useState } from 'react';
import api from '../services/api.js';
import AppNotification from './AppNotification';

const MOTIVO_MIN = 10;

const formatearFecha = (valor) => {
  if (!valor) return '—';
  const d = new Date(valor);
  return Number.isNaN(d.getTime()) ? String(valor) : d.toLocaleString('es-AR');
};

const nombreUsuario = (h) => {
  const nombre = [h.nombre, h.apellido].filter(Boolean).join(' ');
  return nombre || h.email || '—';
};

// Valor del backend → valor del input
const aInput = (tipo, v) => {
  if (v === null || v === undefined) return '';
  if (tipo === 'bool') return v ? 'true' : 'false';
  return String(v);
};

export default function EditorCorreccionGenerica({ clave }) {
  const [busqueda, setBusqueda] = useState('');
  const [resultados, setResultados] = useState([]);
  const [buscando, setBuscando] = useState(false);

  const [registro, setRegistro] = useState(null); // respuesta de GET /correcciones/:clave/:id
  const [form, setForm] = useState({});
  const [motivo, setMotivo] = useState('');
  const [guardando, setGuardando] = useState(false);
  const [mensaje, setMensaje] = useState(null);

  useEffect(() => {
    if (mensaje?.tipo !== 'ok') return;
    const t = setTimeout(() => setMensaje(null), 3500);
    return () => clearTimeout(t);
  }, [mensaje]);

  // Al cambiar de tipo, limpiar la selección
  useEffect(() => {
    setBusqueda('');
    setResultados([]);
    setRegistro(null);
    setMensaje(null);
  }, [clave]);

  const buscar = async (e) => {
    e.preventDefault();
    const q = busqueda.trim();
    if (!q) return;
    try {
      setBuscando(true);
      setMensaje(null);
      const { data } = await api.get(`/correcciones/${clave}/buscar`, { params: { q } });
      setResultados(Array.isArray(data) ? data : []);
    } catch (err) {
      setMensaje({ tipo: 'error', texto: err.response?.data?.message || 'Error al buscar' });
    } finally {
      setBuscando(false);
    }
  };

  const abrir = async (id) => {
    try {
      setMensaje(null);
      const { data } = await api.get(`/correcciones/${clave}/${id}`);
      setRegistro(data);
      const inicial = {};
      for (const c of data.campos) inicial[c.campo] = aInput(c.tipo, data.valores[c.campo]);
      setForm(inicial);
      setMotivo('');
    } catch (err) {
      setMensaje({ tipo: 'error', texto: err.response?.data?.message || 'No se pudo abrir el registro' });
    }
  };

  const guardar = async () => {
    if (motivo.trim().length < MOTIVO_MIN) {
      setMensaje({ tipo: 'error', texto: `Indicá el motivo (mínimo ${MOTIVO_MIN} caracteres)` });
      return;
    }
    const body = { motivo: motivo.trim() };
    for (const c of registro.campos) {
      const v = form[c.campo];
      if (c.tipo === 'bool') body[c.campo] = v === 'true';
      else body[c.campo] = v === '' ? null : v;
    }

    try {
      setGuardando(true);
      const { data } = await api.put(`/correcciones/${clave}/${registro.id}`, body);
      setMensaje({ tipo: 'ok', texto: `Corrección guardada (${data.campos_corregidos.length} campo/s modificado/s)` });
      await abrir(registro.id);
    } catch (err) {
      setMensaje({ tipo: 'error', texto: err.response?.data?.message || 'No se pudo guardar la corrección' });
    } finally {
      setGuardando(false);
    }
  };

  const renderCampo = (c) => {
    const valor = form[c.campo] ?? '';
    const cambiar = (v) => setForm({ ...form, [c.campo]: v });
    const clases = 'w-full border-2 border-gray-200 rounded-lg px-4 py-3 text-sm bg-gray-50 transition-all duration-200 focus:border-green-500 focus:ring-4 focus:ring-green-100 focus:outline-none hover:border-green-300';

    if (c.tipo === 'fk') {
      const opciones = registro.opciones[c.campo] || [];
      return (
        <select value={valor} onChange={(e) => cambiar(e.target.value)} className={clases}>
          {!c.requerido && <option value="">— Sin asignar —</option>}
          {opciones.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      );
    }
    if (c.tipo === 'bool') {
      return (
        <select value={valor} onChange={(e) => cambiar(e.target.value)} className={clases}>
          <option value="true">Sí</option>
          <option value="false">No</option>
        </select>
      );
    }
    if (c.tipo === 'date') {
      return <input type="date" value={valor} onChange={(e) => cambiar(e.target.value)} className={clases} />;
    }
    if (c.tipo === 'int' || c.tipo === 'num') {
      return (
        <input
          type="number"
          step={c.tipo === 'num' ? 'any' : '1'}
          value={valor}
          onChange={(e) => cambiar(e.target.value)}
          className={clases}
        />
      );
    }
    return <input type="text" value={valor} onChange={(e) => cambiar(e.target.value)} className={clases} />;
  };

  return (
    <div className="space-y-6">
      <AppNotification
        show={Boolean(mensaje)}
        message={mensaje?.texto}
        type={mensaje?.tipo === 'ok' ? 'success' : 'error'}
        onClose={() => setMensaje(null)}
      />

      <form onSubmit={buscar} className="bg-white rounded-xl shadow-xl border border-gray-100 p-4 sm:p-6 flex flex-col sm:flex-row gap-3">
        <input
          type="text"
          value={busqueda}
          onChange={(e) => setBusqueda(e.target.value)}
          placeholder="Buscar por nombre, número, CUIT, matrícula o ID"
          className="flex-1 w-full border-2 border-gray-200 rounded-lg px-4 py-3 text-sm bg-gray-50 transition-all duration-200 focus:border-green-500 focus:ring-4 focus:ring-green-100 focus:outline-none hover:border-green-300"
        />
        <button
          type="submit"
          disabled={buscando}
          className="px-6 py-3 rounded-lg font-semibold transition shadow bg-green-600 text-white hover:bg-green-700 disabled:opacity-50"
        >
          {buscando ? 'Buscando...' : 'Buscar'}
        </button>
      </form>

      {resultados.length > 0 && (
        <div className="bg-white rounded-xl shadow-xl border border-gray-100 overflow-x-auto">
          <table className="min-w-full text-sm">
            <tbody className="divide-y divide-gray-200">
              {resultados.map((r) => (
                <tr key={r.id} className="hover:bg-green-50 transition-colors">
                  <td className="px-4 py-3 text-gray-500 w-24">#{r.id}</td>
                  <td className="px-4 py-3 font-medium text-gray-800">{r.etiqueta}</td>
                  <td className="px-4 py-3 text-right">
                    <button type="button" onClick={() => abrir(r.id)} className="px-3 py-1.5 rounded-md text-sm font-medium bg-blue-50 text-blue-700 hover:bg-blue-100 transition">
                      Abrir
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {registro && (
        <>
          <div className="bg-white rounded-xl shadow-xl border-2 border-amber-300 p-4 sm:p-6">
            <h2 className="text-lg font-bold text-gray-800 mb-4">
              {registro.entidad.titulo}: {registro.etiqueta}
            </h2>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
              {registro.campos.map((c) => (
                <label key={c.campo} className="flex flex-col text-sm text-gray-700">
                  <span className="mb-2 font-semibold text-gray-700">
                    {c.label}
                    {c.requerido && <span className="text-red-600"> *</span>}
                  </span>
                  {renderCampo(c)}
                </label>
              ))}
            </div>

            <label className="block text-sm font-semibold text-gray-700 mb-2">
              Motivo de la corrección <span className="text-red-600">*</span>
            </label>
            <textarea
              value={motivo}
              onChange={(e) => setMotivo(e.target.value)}
              rows={2}
              maxLength={1000}
              placeholder="Ej: el productor fue cargado con el CUIT de otra persona; se verificó con la documentación"
              className="w-full border-2 border-gray-200 rounded-lg px-4 py-3 text-sm bg-gray-50 transition-all duration-200 focus:border-green-500 focus:ring-4 focus:ring-green-100 focus:outline-none hover:border-green-300 mb-1"
            />
            <p className={`text-xs mb-4 ${motivo.trim().length >= MOTIVO_MIN ? 'text-gray-500' : 'text-red-600'}`}>
              Mínimo {MOTIVO_MIN} caracteres ({motivo.trim().length}/{MOTIVO_MIN})
            </p>

            <div className="flex justify-end">
              <button
                type="button"
                onClick={guardar}
                disabled={guardando || motivo.trim().length < MOTIVO_MIN}
                className="px-4 py-2.5 rounded-lg font-semibold shadow bg-green-600 text-white hover:bg-green-700 transition disabled:opacity-50"
              >
                {guardando ? 'Guardando...' : 'Guardar corrección'}
              </button>
            </div>
          </div>

          <h2 className="text-lg font-bold text-gray-800">Historial de correcciones</h2>
          <div className="bg-white rounded-xl shadow-xl border border-gray-100 overflow-x-auto">
            <table className="min-w-full text-sm text-gray-700">
              <thead className="bg-green-700 text-white uppercase tracking-wider text-xs text-left">
                <tr>
                  <th className="px-4 py-3 font-semibold">Fecha</th>
                  <th className="px-4 py-3 font-semibold">Usuario</th>
                  <th className="px-4 py-3 font-semibold">Campo</th>
                  <th className="px-4 py-3 font-semibold">Antes</th>
                  <th className="px-4 py-3 font-semibold">Después</th>
                  <th className="px-4 py-3 font-semibold">Motivo</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200">
                {registro.historial.length === 0 && (
                  <tr>
                    <td colSpan={6} className="px-4 py-6 text-center text-gray-500">
                      Este registro no tiene correcciones.
                    </td>
                  </tr>
                )}
                {registro.historial.map((h) => (
                  <tr key={h.id_correccion} className="align-top hover:bg-green-50 transition-colors">
                    <td className="px-4 py-3 whitespace-nowrap">{formatearFecha(h.fecha)}</td>
                    <td className="px-4 py-3">{nombreUsuario(h)}</td>
                    <td className="px-4 py-3">{registro.campos.find((c) => c.campo === h.campo)?.label || h.campo}</td>
                    <td className="px-4 py-3 break-all">{h.valor_antes ?? '—'}</td>
                    <td className="px-4 py-3 break-all">{h.valor_despues ?? '—'}</td>
                    <td className="px-4 py-3">{h.motivo}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}
