import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { DEPARTAMENTOS_BOLIVIA, type RegistroUsuarioInput } from '../types/auth';
import { getPasswordRequirementsMessage } from '../utils/passwordValidation';
import PasswordInput from '../components/PasswordInput';

export function RegisterPage() {
  const navigate = useNavigate();
  const { register, isLoading, error, clearError } = useAuth();

  const [formData, setFormData] = useState<RegistroUsuarioInput & { passwordConfirm?: string }>({
    nombre: '',
    apellido: '',
    correo: '',
    password: '',
    passwordConfirm: '',
    departamento: '' as RegistroUsuarioInput['departamento'],
  });

  const [formErrors, setFormErrors] = useState<Record<string, string>>({});

  const validateForm = (): boolean => {
    const errors: Record<string, string> = {};

    if (!formData.nombre?.trim()) {
      errors.nombre = 'El nombre es requerido';
    }

    if (!formData.apellido?.trim()) {
      errors.apellido = 'El apellido es requerido';
    }

    if (!formData.departamento) {
      errors.departamento = 'Selecciona tu departamento';
    }

    if (!formData.correo?.trim()) {
      errors.correo = 'El correo es requerido';
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.correo)) {
      errors.correo = 'El correo electrónico no es válido';
    }

    if (!formData.password) {
      errors.password = 'La contraseña es requerida';
    } else {
      const passwordError = getPasswordRequirementsMessage(formData.password);
      if (passwordError) errors.password = passwordError;
    }

    if (!formData.passwordConfirm) {
      errors.passwordConfirm = 'Debe confirmar la contraseña';
    } else if (formData.password !== formData.passwordConfirm) {
      errors.passwordConfirm = 'Las contraseñas no coinciden';
    }

    setFormErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value } = e.target;
    const normalizedValue = name === 'nombre' || name === 'apellido'
      ? value.replace(/[0-9]/g, '').replace(/[ \t]{2,}/g, ' ').trimStart()
      : name === 'correo'
        ? value.replace(/\s/g, '').toLowerCase()
        : value;
    setFormData((prev) => ({
      ...prev,
      [name]: normalizedValue,
    }));
    // Limpiar error al editar
    if (formErrors[name]) {
      setFormErrors((prev) => ({
        ...prev,
        [name]: '',
      }));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    clearError();

    if (!validateForm()) {
      return;
    }

    try {
      const { passwordConfirm, ...registerData } = formData;
      await register(registerData as RegistroUsuarioInput);
      // Redirigir a login con mensaje de éxito
      navigate('/login', { state: { message: 'Cuenta registrada. Por favor inicia sesión.' } });
    } catch {
      // El error ya se maneja en el contexto
    }
  };

  return (
    <div className="min-h-screen bg-[#F8F9FA] px-4 py-8 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-6xl overflow-hidden rounded-[28px] border border-slate-200 bg-white shadow-soft">
        <div className="grid lg:grid-cols-2">
          <section className="relative hidden min-h-[720px] flex-col justify-between overflow-hidden bg-hero p-8 text-white lg:flex">
            <div className="absolute inset-0 bg-[#1F4E34]/20" />
            <div className="relative z-10 flex w-full items-center justify-center">
              <img src="/Imagenes/LogoSinFondo.png" alt="Consulta Laboral Bolivia" className="mx-auto h-32 w-auto object-contain" />
            </div>
            <div className="relative z-10 space-y-2">
              <p className="text-sm font-medium uppercase tracking-[0.25em] text-[#E8D6A0]">Registro</p>
              <h1 className="max-w-md text-4xl font-bold leading-tight">Crea tu cuenta en Consulta Laboral Bolivia.</h1>
              <p className="max-w-md text-base text-slate-100/90">
                Accede a consultas laborales, cálculos orientativos y documentos desde un solo lugar.
              </p>
            </div>
            <p className="relative z-10 flex items-center gap-3 text-sm text-slate-100/90">
              <span className="h-2 w-2 rounded-full bg-[#C49A45] shadow-[0_0_18px_rgba(196,154,69,0.8)]" />
              Tu información de registro se asocia a tu cuenta.
            </p>
            <span className="glow-node left-[12%] top-[22%]" />
            <span className="glow-node right-[22%] top-[18%]" />
            <span className="glow-node left-[60%] bottom-[20%]" />
            <span className="glow-node right-[18%] top-[52%]" />
          </section>

          <section className="flex items-center justify-center bg-white p-6 sm:p-10">
            <div className="w-full max-w-md">
              <header className="mb-6 text-center lg:text-left">
                <p className="text-sm font-semibold uppercase tracking-[0.25em] text-[#C49A45]">Nueva cuenta</p>
                <h2 className="mt-2 text-3xl font-bold text-[#1F4E34]">Crear cuenta</h2>
                <p className="mt-2 text-sm text-slate-600">Completa tus datos para registrarte.</p>
              </header>

              {error && (
                <div role="alert" className="mb-5 rounded-xl border border-[#8B0000]/20 bg-[#8B0000]/5 px-4 py-3 text-sm text-[#8B0000]">
                  {error}
                </div>
              )}

              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="nombre" className="mb-1.5 block text-sm font-medium text-slate-700">Nombre</label>
                    <input
                      id="nombre"
                      name="nombre"
                      type="text"
                      autoComplete="given-name"
                      value={formData.nombre}
                      onChange={handleChange}
                      aria-invalid={Boolean(formErrors.nombre)}
                      className={`input-field ${formErrors.nombre ? 'border-red-500 bg-red-50' : ''}`}
                      placeholder="Nombre"
                    />
                    {formErrors.nombre && <p className="mt-1 text-xs text-red-600">{formErrors.nombre}</p>}
                  </div>

                  <div>
                    <label htmlFor="apellido" className="mb-1.5 block text-sm font-medium text-slate-700">Apellido</label>
                    <input
                      id="apellido"
                      name="apellido"
                      type="text"
                      autoComplete="family-name"
                      value={formData.apellido}
                      onChange={handleChange}
                      aria-invalid={Boolean(formErrors.apellido)}
                      className={`input-field ${formErrors.apellido ? 'border-red-500 bg-red-50' : ''}`}
                      placeholder="Apellido"
                    />
                    {formErrors.apellido && <p className="mt-1 text-xs text-red-600">{formErrors.apellido}</p>}
                  </div>
                </div>

                <div>
                  <label htmlFor="correo" className="mb-1.5 block text-sm font-medium text-slate-700">Correo electrónico</label>
                  <input
                    id="correo"
                    name="correo"
                    type="email"
                    autoComplete="email"
                    value={formData.correo}
                    onChange={handleChange}
                    aria-invalid={Boolean(formErrors.correo)}
                    className={`input-field ${formErrors.correo ? 'border-red-500 bg-red-50' : ''}`}
                    placeholder="correo@ejemplo.com"
                  />
                  {formErrors.correo && <p className="mt-1 text-xs text-red-600">{formErrors.correo}</p>}
                </div>

                <div>
                  <label htmlFor="departamento" className="mb-1.5 block text-sm font-medium text-slate-700">Departamento de Bolivia</label>
                  <select
                    id="departamento"
                    name="departamento"
                    value={formData.departamento}
                    onChange={handleChange}
                    aria-invalid={Boolean(formErrors.departamento)}
                    className={`input-field ${formErrors.departamento ? 'border-red-500 bg-red-50' : ''}`}
                  >
                    <option value="">Selecciona tu departamento</option>
                    {DEPARTAMENTOS_BOLIVIA.map((departamento) => (
                      <option key={departamento} value={departamento}>{departamento}</option>
                    ))}
                  </select>
                  {formErrors.departamento && <p className="mt-1 text-xs text-red-600">{formErrors.departamento}</p>}
                </div>

                <div>
                  <label htmlFor="password" className="mb-1.5 block text-sm font-medium text-slate-700">Contraseña</label>
                  <PasswordInput
                    id="password"
                    name="password"
                    autoComplete="new-password"
                    value={formData.password}
                    onChange={handleChange}
                    aria-invalid={Boolean(formErrors.password)}
                    className={`input-field ${formErrors.password ? 'border-red-500 bg-red-50' : ''}`}
                    placeholder="Mínimo 8 caracteres"
                  />
                  {formErrors.password && <p className="mt-1 text-xs text-red-600">{formErrors.password}</p>}
                  <p className="mt-1.5 text-xs text-slate-500">
                    Mínimo 8 caracteres, con una mayúscula, un número y un carácter especial (!@#$%^&amp;*.,).
                  </p>
                </div>

                <div>
                  <label htmlFor="passwordConfirm" className="mb-1.5 block text-sm font-medium text-slate-700">Confirmar contraseña</label>
                  <PasswordInput
                    id="passwordConfirm"
                    name="passwordConfirm"
                    autoComplete="new-password"
                    value={formData.passwordConfirm}
                    onChange={handleChange}
                    aria-invalid={Boolean(formErrors.passwordConfirm)}
                    className={`input-field ${formErrors.passwordConfirm ? 'border-red-500 bg-red-50' : ''}`}
                    placeholder="Repite tu contraseña"
                  />
                  {formErrors.passwordConfirm && <p className="mt-1 text-xs text-red-600">{formErrors.passwordConfirm}</p>}
                </div>

                <button type="submit" disabled={isLoading} className="btn-primary w-full py-3 text-base disabled:cursor-wait disabled:opacity-60">
                  {isLoading ? 'Creando cuenta...' : 'Crear cuenta'}
                </button>
              </form>

              <p className="mt-5 text-center text-sm text-slate-600">
                ¿Ya tienes cuenta?{' '}
                <Link to="/login" className="font-semibold text-[#1F4E34] transition hover:text-[#C49A45]">Inicia sesión aquí</Link>
              </p>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
