import React, { useState, useEffect } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import api from '../services/api';
import AppNotification from 'src/components/AppNotification';
import DetalleFaenaForm from '../components/DetalleFaenaForm';
import { formatDateForAPI } from '../utils/dateFormatter';
import {
  HiArrowLeft,
  HiOutlineArrowPath,
  HiOutlineCheckCircle,
  HiOutlineExclamationTriangle,
  HiOutlineScissors,
} from 'react-icons/hi2';

const DetableFaenaPage = () => {
  const { idTropa } = useParams();
  const navigate = useNavigate();
  const [faena, setFaena] = useState(null);
  const [modo] = useState('crear');
  const [resumen, setResumen] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [retryCount, setRetryCount] = useState(0);

  // Aviso flotante (mismo estilo que el resto del sistema); se cierra solo
  const [aviso, setAviso] = useState({ show: false, type: 'success', text: '' });
  const mostrarAviso = (type, text) => {
    setAviso({ show: true, type, text });
    setTimeout(() => setAviso({ show: false, type: 'success', text: '' }), 3500);
  };

  // Función para formatear fecha evitando desfase de zona horaria
  const formatDate = (f) => {
    if (!f) return '—';
    try {
      // Si viene como string "YYYY-MM-DD", parsearlo directamente sin New Date (que lo interpreta como UTC)
      if (typeof f === 'string' && /^\d{4}-\d{2}-\d{2}/.test(f)) {
        const [year, month, day] = f.split('T')[0].split('-');
        const date = new Date(year, parseInt(month) - 1, day);
        return date.toLocaleDateString('es-AR');
      }
      return new Date(f).toLocaleDateString('es-AR');
    } catch (e) {
      return '—';
    }
  };

  useEffect(() => {
    // Usar AbortController para cancelar peticiones si el componente se desmonta
    const controller = new AbortController();
    let isMounted = true;

    const fetchTropaYDetalle = async () => {
      if (!idTropa) {
        console.error('[DetableFaenaPage] idTropa no proporcionado');
        if (isMounted) {
          setError('ID de tropa inválido');
          setLoading(false);
        }
        return;
      }

      try {
        if (isMounted) setLoading(true);

        // Obtener datos en paralelo (más rápido que secuencial)
        const [tropaRes, detalleRes] = await Promise.all([
          api.get(`/tropas/${idTropa}`, { signal: controller.signal }),
          api.get(`/tropas/${idTropa}/detalle`, { signal: controller.signal }),
        ]);

        // Si el componente se desmontó mientras esperábamos, no actualizar estado
        if (!isMounted) return;

        const tropa = tropaRes.data?.data || tropaRes.data || {};
        console.log('[DetableFaenaPage] Datos tropa:', tropa);

        let detalleData = detalleRes.data;
        console.log('[DetableFaenaPage] Respuesta detalle raw:', detalleRes.data);

        if (detalleData && typeof detalleData === 'object') {
          if (detalleData.data) detalleData = detalleData.data;
          if (!Array.isArray(detalleData)) {
            detalleData = detalleData.categorias || [];
          }
        }

        // Normalizar categorías: agregar campos faltantes
        const categoriasNormalizadas = Array.isArray(detalleData)
          ? detalleData.map((cat) => ({
              ...cat,
              id_tropa_detalle: cat.id_tropa_detalle || cat.id || null,
              nombre:
                cat.nombre ||
                cat.nombre_categoria ||
                cat.nombre_cat ||
                cat.categoria ||
                'Categoría sin nombre',
              cantidad: cat.cantidad || 0,
              remanente:
                cat.remanente ?? cat.remanente_total ?? (cat.cantidad || 0),
              especie: cat.especie || cat.nombre_especie || '',
            }))
          : [];

        console.log('[DetableFaenaPage] Categorías normalizadas:', categoriasNormalizadas);

        // Normalizar especie
        let especie = tropa.especie || tropa.nombre_especie || '';
        if (!especie && categoriasNormalizadas.length > 0) {
          especie = categoriasNormalizadas[0].especie || '';
        }

        // Construir objeto faena
        if (isMounted) {
          setFaena({
            id_tropa: idTropa,
            n_tropa: tropa.n_tropa || tropa.nTropa || '',
            dte_dtu: tropa.dte_dtu || tropa.dte || tropa.dtu || '',
            fecha: tropa.fecha || tropa.fecha_ingreso || new Date().toISOString(),
            especie: especie || 'Especie',
            categorias: categoriasNormalizadas,
          });
          setError(null);
          setLoading(false);
        }
      } catch (err) {
        // Ignorar errores de AbortError (usuario navegó o componente se desmontó)
        if (err.name === 'AbortError') {
          console.log('[DetableFaenaPage] Petición cancelada (componente desmontado)');
          return;
        }

        console.error('[DetableFaenaPage] Error al cargar datos:', err);

        if (isMounted) {
          const errorMessage = err.response?.data?.error ||
            err.message ||
            'Error al cargar datos de la tropa. Intenta de nuevo.';
          setError(errorMessage);
          setFaena(null);
          setLoading(false);
        }
      }
    };

    fetchTropaYDetalle();

    // Cleanup: cancelar peticiones si el componente se desmonta
    return () => {
      isMounted = false;
      controller.abort();
    };
  }, [idTropa, retryCount]);

  // Función para reintentar cargar datos
  const handleRetry = () => {
    setError(null);
    setFaena(null);
    setLoading(true);
    setRetryCount((prev) => prev + 1);
  };

  const handleSubmit = async (datos) => {
    if (!faena?.id_tropa) {
      mostrarAviso('error', 'No se pudo obtener el ID de la tropa.');
      return;
    }

    const payload = {
      id_tropa: faena.id_tropa,
      fecha_faena: formatDateForAPI(datos.fecha),
      hora_faena: datos.hora || null,
      categorias: datos.categorias
        .filter((c) => c.cantidad > 0)
        .map((c) => ({
          id_tropa_detalle: c.id_tropa_detalle,
          cantidad: c.cantidad,
        })),
    };

    if (!payload.categorias.length) {
      mostrarAviso('error', 'Debes ingresar al menos una categoría con cantidad.');
      return;
    }

    try {
      console.log('[DetalleFaenaPage] Enviando payload:', payload);

      const res = await api.post('/faena/registrar', payload);

      console.log('[DetalleFaenaPage] Respuesta exitosa:', res.data);
      // (Sin aviso flotante: la pantalla de confirmación ya lo indica)

      // Animales que le quedan a la tropa después de esta faena
      const faenadosAhora = datos.categorias.reduce((s, c) => s + (Number(c.cantidad) || 0), 0);
      const remanenteAntes = (faena.categorias || []).reduce(
        (s, c) => s + (Number(c.remanente) || 0),
        0,
      );

      setResumen({
        id_faena: res.data.id_faena,
        fecha: datos.fecha,
        hora: datos.hora,
        n_tropa: faena.n_tropa,
        dte_dtu: faena.dte_dtu,
        especie: faena.especie,
        categorias: datos.categorias.filter((c) => Number(c.cantidad) > 0),
        total: faenadosAhora,
        restantes: Math.max(remanenteAntes - faenadosAhora, 0),
      });
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      console.error('[DetalleFaenaPage] Error al guardar faena:', err);

      if (err.response?.status === 401) {
        mostrarAviso('error', 'Sesión expirada. Volvé a iniciar sesión.');
        setTimeout(() => navigate('/login'), 2000);
        return;
      }

      if (err.response?.status === 403) {
        mostrarAviso('error', 'No tenés permisos para registrar faenas.');
        return;
      }

      if (err.response?.status === 400) {
        const errorMsg = err.response?.data?.error || 'Datos inválidos';
        mostrarAviso('error', errorMsg);
        return;
      }

      mostrarAviso('error', 'No se pudo guardar la faena. Intenta de nuevo.');
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 px-4 py-6 sm:px-6 lg:px-8">
      <AppNotification
        show={aviso.show}
        message={aviso.text}
        type={aviso.type}
        onClose={() => setAviso({ show: false, type: 'success', text: '' })}
      />
      <div className="max-w-5xl mx-auto">
        <h1 className="text-2xl sm:text-3xl font-bold text-slate-800 text-center mb-8">
          Faena
        </h1>

        {loading ? (
          <div className="bg-blue-50 border-l-4 border-blue-400 text-blue-800 p-4 rounded-md text-center">
            <p className="font-semibold">Cargando datos de la tropa...</p>
          </div>
        ) : error ? (
          <div className="bg-red-50 border-l-4 border-red-400 text-red-800 p-4 rounded-md text-center">
            <p className="font-semibold mb-1">Error al cargar</p>
            <p className="mb-4 text-sm">{error}</p>
            <div className="flex gap-3 justify-center">
              <button
                onClick={handleRetry}
                className="px-4 py-2 rounded-lg bg-red-700 text-white hover:bg-red-800 transition-colors"
              >
                <HiOutlineArrowPath className="inline-block align-[-3px] mr-1.5" aria-hidden="true" />Reintentar
              </button>
              <button
                onClick={() => navigate('/faena')}
                className="px-4 py-2 rounded-lg bg-gray-600 text-white hover:bg-gray-700 transition-colors"
              >
                <HiArrowLeft className="inline-block align-[-3px] mr-1.5" aria-hidden="true" />Volver a Faena
              </button>
            </div>
          </div>
        ) : resumen ? (
          <ResumenFaena
            resumen={resumen}
            formatDate={formatDate}
            onSeguirFaenando={() => {
              // Vuelve al formulario de esta misma tropa con los remanentes actualizados
              setResumen(null);
              handleRetry();
            }}
          />
        ) : faena ? (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-8">
              <Card title="N° de Tropa" value={faena.n_tropa} />
              <Card title="DTE / DTU" value={faena.dte_dtu} />
              <Card
                title="Fecha de ingreso"
                value={formatDate(faena.fecha)}
              />
            </div>

            <div className="mb-6">
              <span className="text-sm text-slate-500">Especie</span>
              <p className="text-2xl font-bold text-slate-800">
                {faena.especie}
              </p>
            </div>

            <DetalleFaenaForm
              modo={modo}
              faena={faena}
              onSubmit={handleSubmit}
            />
          </>
        ) : (
          <div className="bg-yellow-50 border-l-4 border-yellow-400 text-yellow-800 p-4 rounded-md text-center">
            <p className="font-semibold mb-1">Sin animales registrados</p>
            <p>La tropa no tiene animales cargados para faenar.</p>
            <button
              onClick={() => navigate('/faena')}
              className="mt-4 px-4 py-2 rounded-lg bg-yellow-700 text-white hover:bg-yellow-800"
            >
              <HiArrowLeft className="inline-block align-[-3px] mr-1.5" aria-hidden="true" />Volver a Faena
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

const Card = ({ title, value }) => (
  <div className="bg-white rounded-xl shadow border border-slate-200 p-4 text-center">
    <p className="text-xs text-slate-500 mb-1">{title}</p>
    <p className="text-lg font-semibold text-slate-800">{value}</p>
  </div>
);

// Confirmación después de registrar: resumen + próximos pasos
const ResumenFaena = ({ resumen, formatDate, onSeguirFaenando }) => {
  const ico = 'inline-block align-[-3px] mr-1.5';
  const boton =
    'inline-flex items-center justify-center px-4 py-2.5 rounded-lg font-semibold text-sm transition focus:outline-none focus-visible:ring-2 focus-visible:ring-green-600';

  return (
    <div className="w-full max-w-3xl mx-auto bg-white rounded-2xl shadow-lg ring-1 ring-slate-200 overflow-hidden">
      {/* Encabezado */}
      <div className="bg-green-50 border-b border-green-200 px-5 sm:px-6 py-5 flex items-start gap-4">
        <div className="flex-shrink-0 flex items-center justify-center w-12 h-12 rounded-full bg-green-100 text-green-700">
          <HiOutlineCheckCircle size={28} aria-hidden="true" />
        </div>
        <div className="min-w-0">
          <h2 className="text-lg sm:text-xl font-bold text-green-800">
            Faena #{resumen.id_faena} registrada
          </h2>
          <p className="text-sm text-slate-600 mt-0.5">
            Tropa <span className="font-semibold text-slate-800">{resumen.n_tropa}</span>
            {resumen.dte_dtu && <> · DTE/DTU {resumen.dte_dtu}</>}
            {' · '}
            {formatDate(resumen.fecha)}
            {resumen.hora && ` ${resumen.hora}`}
          </p>
        </div>
      </div>

      <div className="px-5 sm:px-6 py-5 space-y-5">
        {/* Animales faenados */}
        <div className="overflow-hidden rounded-lg border border-slate-200">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-slate-600">
              <tr>
                <th className="px-4 py-2 text-left font-semibold">{resumen.especie}</th>
                <th className="px-4 py-2 text-right font-semibold">Faenados</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {resumen.categorias.map((cat, i) => (
                <tr key={cat.id_tropa_detalle ?? i}>
                  <td className="px-4 py-2 text-slate-700">
                    {cat.nombre || `Detalle ${cat.id_tropa_detalle}`}
                  </td>
                  <td className="px-4 py-2 text-right font-medium text-slate-800">{cat.cantidad}</td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="bg-green-50 border-t border-green-200">
                <td className="px-4 py-2 font-bold text-green-800">Total</td>
                <td className="px-4 py-2 text-right font-bold text-green-800">{resumen.total}</td>
              </tr>
            </tfoot>
          </table>
        </div>

        {/* Estado de la tropa */}
        {resumen.restantes > 0 ? (
          <div className="flex items-start gap-2 rounded-lg bg-amber-50 border border-amber-200 px-4 py-3 text-sm text-amber-800">
            <HiOutlineExclamationTriangle size={18} className="flex-shrink-0 mt-0.5" aria-hidden="true" />
            <span>
              A la tropa le {resumen.restantes === 1 ? 'queda' : 'quedan'}{' '}
              <strong>{resumen.restantes}</strong> {resumen.restantes === 1 ? 'animal' : 'animales'} por faenar.
            </span>
          </div>
        ) : (
          <div className="flex items-start gap-2 rounded-lg bg-green-50 border border-green-200 px-4 py-3 text-sm text-green-800">
            <HiOutlineCheckCircle size={18} className="flex-shrink-0 mt-0.5" aria-hidden="true" />
            <span>La tropa quedó faenada por completo.</span>
          </div>
        )}

        {/* Próximos pasos */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
          <Link
            to={`/decomisos/nuevo/${resumen.id_faena}`}
            className={`${boton} bg-green-700 text-white hover:bg-green-800 shadow`}
          >
            <HiOutlineScissors className={ico} aria-hidden="true" />
            Registrar decomisos de esta faena
          </Link>
          {resumen.restantes > 0 ? (
            <button
              type="button"
              onClick={onSeguirFaenando}
              className={`${boton} bg-green-50 text-green-700 hover:bg-green-100`}
            >
              <HiOutlineArrowPath className={ico} aria-hidden="true" />
              Seguir faenando esta tropa
            </button>
          ) : (
            <Link
              to="/faena/faenas-realizadas"
              className={`${boton} bg-blue-50 text-blue-700 hover:bg-blue-100`}
            >
              <HiOutlineCheckCircle className={ico} aria-hidden="true" />
              Ver en Faenas Realizadas
            </Link>
          )}
          <Link to="/faena" className={`${boton} bg-slate-100 text-slate-700 hover:bg-slate-200`}>
            <HiArrowLeft className={ico} aria-hidden="true" />
            Volver a Tropas a Faenar
          </Link>
          {resumen.restantes > 0 && (
            <Link
              to="/faena/faenas-realizadas"
              className={`${boton} bg-blue-50 text-blue-700 hover:bg-blue-100`}
            >
              <HiOutlineCheckCircle className={ico} aria-hidden="true" />
              Ver en Faenas Realizadas
            </Link>
          )}
        </div>
      </div>
    </div>
  );
};

export default DetableFaenaPage;
