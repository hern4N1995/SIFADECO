import { useEffect, useState } from 'react';
import api from '../services/api';
import AppNotification from 'src/components/AppNotification';
import { HiEye, HiEyeSlash } from 'react-icons/hi2';
import { HiOutlineLockClosed, HiOutlinePencilSquare, HiOutlineUser } from 'react-icons/hi2';
import { sinEmojiInicial } from '../utils/textoVisible';

/* ------------------------------------------------------------------ */
/*  InputField reutilizable                                           */
/* ------------------------------------------------------------------ */
const InputField = ({
  label,
  name,
  value,
  onChange,
  required = false,
  type = 'text',
  disabled = false,
  placeholder = '',
  showPasswordToggle = false,
  showPassword = false,
  onTogglePassword = null,
}) => (
  <div className="flex flex-col">
    <label className="mb-2 font-semibold text-gray-700 text-sm">{label}</label>
    <div className="relative">
      <input
        type={showPasswordToggle && showPassword ? 'text' : type}
        name={name}
        value={value}
        onChange={onChange}
        required={required}
        disabled={disabled}
        placeholder={placeholder}
        className={`w-full border-2 rounded-lg px-4 py-3 text-sm transition-all duration-200 ${
          showPasswordToggle ? 'pr-12' : ''
        } ${
          disabled
            ? 'bg-gray-100 border-gray-200 text-gray-500'
            : 'bg-gray-50 border-gray-200 focus:border-green-500 focus:ring-4 focus:ring-green-100 focus:outline-none hover:border-green-300'
        }`}
      />
      {showPasswordToggle && onTogglePassword && (
        <button
          type="button"
          onClick={onTogglePassword}
          className="absolute right-3 top-1/2 transform -translate-y-1/2 text-gray-500 hover:text-gray-700"
        >
          {showPassword ? (
            <HiEyeSlash size={20} />
          ) : (
            <HiEye size={20} />
          )}
        </button>
      )}
    </div>
  </div>
);

export default function PerfilPage() {
  const [usuario, setUsuario] = useState(null);
  const [form, setForm] = useState({ email: '', n_telefono: '' });
  const [passwordForm, setPasswordForm] = useState({ oldPassword: '', newPassword: '', confirmPassword: '' });
  const [editMode, setEditMode] = useState({ email: false, n_telefono: false, password: false });
  const [showPasswords, setShowPasswords] = useState({ oldPassword: false, newPassword: false, confirmPassword: false });
  const [loading, setLoading] = useState(false);
  // Aviso flotante (mismo estilo que el resto del sistema); se cierra solo
  const [mensaje, setMensaje] = useState({ type: 'success', text: '' });
  const mostrarAviso = (type, text) => {
    setMensaje({ type, text });
    setTimeout(() => setMensaje({ type: 'success', text: '' }), 3500);
  };
  const [passwordError, setPasswordError] = useState('');

  useEffect(() => {
    const token = localStorage.getItem('token');
    api
      .get('/usuarios/perfil', {
        headers: { Authorization: `Bearer ${token}` },
      })
      .then((res) => {
        setUsuario(res.data);
        setForm({
          email: res.data.email,
          n_telefono: res.data.n_telefono || '',
        });
      })
      .catch(() => mostrarAviso('error', 'Error al cargar perfil.'));
  }, []);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  const handlePasswordChange = (e) => {
    const { name, value } = e.target;
    setPasswordForm((prev) => ({ ...prev, [name]: value }));
    setPasswordError('');
  };

  const togglePasswordVisibility = (field) => {
    setShowPasswords((prev) => ({ ...prev, [field]: !prev[field] }));
  };

  const buildPayload = () => {
    const payload = {};
    if (form.email !== usuario.email) {
      payload.email = form.email;
    }
    if (form.n_telefono !== usuario.n_telefono) {
      payload.n_telefono = form.n_telefono;
    }
    return payload;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);

    const token = localStorage.getItem('token');
    const payload = buildPayload();

    if (Object.keys(payload).length === 0) {
      mostrarAviso('success', 'No hay cambios para guardar.');
      setLoading(false);
      return;
    }

    try {
      await api.put('/usuarios/perfil', payload, {
        headers: { Authorization: `Bearer ${token}` },
      });
      mostrarAviso('success', 'Datos actualizados correctamente.');
      setEditMode({ email: false, n_telefono: false, password: false });
    } catch (err) {
      console.error('❌ Error al actualizar perfil:', err);
      mostrarAviso('error', 'Error al actualizar datos.');
    } finally {
      setLoading(false);
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    setPasswordError('');

    if (passwordForm.newPassword !== passwordForm.confirmPassword) {
      setPasswordError('❌ Las contraseñas no coinciden.');
      return;
    }

    if (passwordForm.newPassword.length < 6) {
      setPasswordError('❌ La contraseña debe tener al menos 6 caracteres.');
      return;
    }

    setLoading(true);
    const token = localStorage.getItem('token');

    try {
      await api.put('/usuarios/cambiar-contrasena', passwordForm, {
        headers: { Authorization: `Bearer ${token}` },
      });
      mostrarAviso('success', 'Contraseña actualizada correctamente.');
      setPasswordForm({ oldPassword: '', newPassword: '', confirmPassword: '' });
      setEditMode((prev) => ({ ...prev, password: false }));
    } catch (err) {
      console.error('❌ Error al cambiar contraseña:', err);
      setPasswordError(err.response?.data?.error || '❌ Error al cambiar la contraseña.');
    } finally {
      setLoading(false);
    }
  };

  const toggleEdit = (field) => {
    setEditMode((prev) => ({ ...prev, [field]: !prev[field] }));
  };

  const cancelEdit = (field) => {
    if (field === 'password') {
      setPasswordForm({ oldPassword: '', newPassword: '', confirmPassword: '' });
      setPasswordError('');
    } else {
      setForm((prev) => ({ ...prev, [field]: usuario[field] || '' }));
    }
    setEditMode((prev) => ({ ...prev, [field]: false }));
  };

  if (!usuario)
    return (
      <div className="min-h-screen flex items-center justify-center text-gray-500">
        Cargando perfil...
      </div>
    );

  const formatFecha = (f) =>
    new Date(f).toLocaleDateString('es-AR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    });

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100 px-4 sm:py-8 py-6">
      <div className="max-w-4xl mx-auto space-y-8">
        {/* Encabezado */}
        <h1 className="text-2xl md:text-3xl font-extrabold text-gray-800 text-center drop-shadow">
          <HiOutlineUser className="inline-block align-[-4px] mr-2 text-green-700" aria-hidden="true" />Mi Perfil
        </h1>

        {/* Formulario */}
        <div className="bg-white rounded-2xl shadow-xl border border-gray-100 p-4 sm:p-6">
          <form
            onSubmit={handleSubmit}
            className="grid grid-cols-1 sm:grid-cols-2 gap-4"
          >
            {/* Datos no editables */}
            <InputField label="Nombre" value={usuario.nombre} disabled />
            <InputField label="Apellido" value={usuario.apellido} disabled />
            <InputField label="DNI" value={usuario.dni} disabled />
            <InputField
              label="Fecha de creación"
              value={formatFecha(usuario.creado_en)}
              disabled
            />
            <InputField label="Planta" value={usuario.planta} disabled />
            <InputField label="Rol" value={usuario.rol_descripcion} disabled />

            {/* Email editable */}
            <div className="flex flex-col">
              <InputField
                label="Email"
                name="email"
                value={form.email}
                onChange={handleChange}
                disabled={!editMode.email}
                type="email"
              />
              <div className="mt-2 flex gap-2">
                {!editMode.email ? (
                  <button
                    type="button"
                    onClick={() => toggleEdit('email')}
                    className="px-4 py-2 bg-yellow-600 text-white rounded-lg text-sm hover:bg-yellow-700 transition shadow"
                  >
                    <HiOutlinePencilSquare className="inline-block align-[-3px] mr-1.5" aria-hidden="true" />Modificar
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => cancelEdit('email')}
                    className="px-4 py-2 bg-gray-400 text-white rounded-lg text-sm hover:bg-gray-500 transition shadow"
                  >
                    Cancelar
                  </button>
                )}
              </div>
            </div>

            {/* Teléfono editable */}
            <div className="flex flex-col">
              <InputField
                label="Teléfono"
                name="n_telefono"
                value={form.n_telefono}
                onChange={handleChange}
                disabled={!editMode.n_telefono}
                type="tel"
              />
              <div className="mt-2 flex gap-2">
                {!editMode.n_telefono ? (
                  <button
                    type="button"
                    onClick={() => toggleEdit('n_telefono')}
                    className="px-4 py-2 bg-yellow-600 text-white rounded-lg text-sm hover:bg-yellow-700 transition shadow"
                  >
                    <HiOutlinePencilSquare className="inline-block align-[-3px] mr-1.5" aria-hidden="true" />Modificar
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => cancelEdit('n_telefono')}
                    className="px-4 py-2 bg-gray-400 text-white rounded-lg text-sm hover:bg-gray-500 transition shadow"
                  >
                    Cancelar
                  </button>
                )}
              </div>
            </div>

            {/* Botón guardar */}
            <div className="sm:col-span-2 flex justify-end pt-4">
              <button
                type="submit"
                disabled={loading || (!editMode.email && !editMode.n_telefono)}
                className={`px-6 py-3 bg-green-600 text-white font-semibold rounded-lg shadow-md hover:bg-green-700 transition ${
                  loading || (!editMode.email && !editMode.n_telefono)
                    ? 'opacity-50 cursor-not-allowed'
                    : ''
                }`}
              >
                {loading ? 'Guardando...' : 'Guardar Cambios'}
              </button>
            </div>
          </form>

          {/* Mensaje */}
          <AppNotification
            show={Boolean(mensaje.text)}
            message={mensaje.text}
            type={mensaje.type}
            onClose={() => setMensaje({ type: 'success', text: '' })}
          />
        </div>

        {/* Sección de cambio de contraseña (para roles 1, 2 y 3) */}
        {(usuario.id_rol === 1 || usuario.id_rol === 2 || usuario.id_rol === 3 || usuario.id_rol === 4) && (
          <div className="bg-white rounded-2xl shadow-xl border border-gray-100 p-4 sm:p-6">
            <h2 className="text-xl md:text-2xl font-bold text-gray-800 mb-6">
              <HiOutlineLockClosed className="inline-block align-[-4px] mr-2 text-green-700" aria-hidden="true" />Cambiar Contraseña
            </h2>

            <form onSubmit={handleChangePassword} className="space-y-6">
              {!editMode.password ? (
                <button
                  type="button"
                  onClick={() => toggleEdit('password')}
                  className="px-6 py-3 bg-yellow-600 text-white font-semibold rounded-lg shadow-md hover:bg-yellow-700 transition"
                >
                  <HiOutlinePencilSquare className="inline-block align-[-3px] mr-1.5" aria-hidden="true" />Cambiar Contraseña
                </button>
              ) : (
                <>
                  <div className="space-y-4">
                    <InputField
                      label="Contraseña Actual"
                      name="oldPassword"
                      value={passwordForm.oldPassword}
                      onChange={handlePasswordChange}
                      type="password"
                      required
                      placeholder="Ingresa tu contraseña actual"
                      showPasswordToggle={true}
                      showPassword={showPasswords.oldPassword}
                      onTogglePassword={() => togglePasswordVisibility('oldPassword')}
                    />
                    <InputField
                      label="Nueva Contraseña"
                      name="newPassword"
                      value={passwordForm.newPassword}
                      onChange={handlePasswordChange}
                      type="password"
                      required
                      placeholder="Ingresa tu nueva contraseña"
                      showPasswordToggle={true}
                      showPassword={showPasswords.newPassword}
                      onTogglePassword={() => togglePasswordVisibility('newPassword')}
                    />
                    <InputField
                      label="Confirmar Contraseña"
                      name="confirmPassword"
                      value={passwordForm.confirmPassword}
                      onChange={handlePasswordChange}
                      type="password"
                      required
                      placeholder="Confirma tu nueva contraseña"
                      showPasswordToggle={true}
                      showPassword={showPasswords.confirmPassword}
                      onTogglePassword={() => togglePasswordVisibility('confirmPassword')}
                    />
                  </div>

                  {/* Errores de validación */}
                  {passwordError && (
                    <div className="mt-4 p-3 bg-red-100 border border-red-300 rounded-lg text-red-700 text-sm">
                      {sinEmojiInicial(passwordError)}
                    </div>
                  )}

                  {/* Botones */}
                  <div className="flex gap-3 justify-end pt-4">
                    <button
                      type="button"
                      onClick={() => cancelEdit('password')}
                      className="px-6 py-3 bg-gray-400 text-white font-semibold rounded-lg shadow-md hover:bg-gray-500 transition"
                    >
                      Cancelar
                    </button>
                    <button
                      type="submit"
                      disabled={loading}
                      className={`px-6 py-3 bg-green-600 text-white font-semibold rounded-lg shadow-md hover:bg-green-700 transition ${
                        loading ? 'opacity-50 cursor-not-allowed' : ''
                      }`}
                    >
                      {loading ? 'Guardando...' : 'Cambiar Contraseña'}
                    </button>
                  </div>
                </>
              )}
            </form>
          </div>
        )}
      </div>
    </div>
  );
}
