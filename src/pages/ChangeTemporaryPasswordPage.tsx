import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { getPasswordRequirementsMessage } from '../utils/passwordValidation';

export default function ChangeTemporaryPasswordPage(): JSX.Element {
  const navigate = useNavigate();
  const { user, token, login, logout } = useAuth();
  const [passwordActual, setPasswordActual] = useState('');
  const [passwordNueva, setPasswordNueva] = useState('');
  const [passwordConfirm, setPasswordConfirm] = useState('');
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>): Promise<void> => {
    event.preventDefault();
    setError('');

    if (!user || !token) {
      setError('La sesión no está disponible. Inicia sesión nuevamente.');
      return;
    }

    const passwordError = getPasswordRequirementsMessage(passwordNueva);
    if (passwordError) {
      setError(passwordError);
      return;
    }
    if (passwordNueva !== passwordConfirm) {
      setError('Las contraseñas nuevas no coinciden.');
      return;
    }

    setIsSubmitting(true);
    try {
      const response = await fetch('/api/users/change-password', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ passwordActual, passwordNueva, passwordConfirm }),
      });
      const body = await response.json() as { message?: string };
      if (!response.ok) {
        throw new Error(body.message || 'No se pudo cambiar la contraseña.');
      }

      const account = await login({ correo: user.correo, password: passwordNueva });
      navigate(account.rol === 'ADMINISTRADOR' ? '/admin/normativa' : '/chat', { replace: true });
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : 'No se pudo cambiar la contraseña.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleLogout = (): void => {
    logout();
    navigate('/login', { replace: true });
  };

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#F8F9FA] px-4 py-10">
      <section className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-soft sm:p-8">
        <p className="text-sm font-semibold uppercase tracking-wide text-[#1F4E34]">
          Seguridad de la cuenta
        </p>
        <h1 className="mt-2 text-2xl font-bold text-slate-900">Crea tu contraseña personal</h1>
        <p className="mt-3 text-sm leading-6 text-slate-600">
          Para proteger tu cuenta, cambia la contraseña temporal enviada a tu correo antes de continuar.
        </p>

        <form onSubmit={(event) => void handleSubmit(event)} className="mt-6 space-y-4">
          <label className="block text-sm font-medium text-slate-700">
            Contraseña temporal
            <input
              required
              type="password"
              autoComplete="current-password"
              value={passwordActual}
              onChange={(event) => setPasswordActual(event.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"
            />
          </label>
          <label className="block text-sm font-medium text-slate-700">
            Nueva contraseña
            <input
              required
              type="password"
              autoComplete="new-password"
              value={passwordNueva}
              onChange={(event) => setPasswordNueva(event.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"
            />
            <span className="mt-1 block text-xs font-normal text-slate-500">
              Mínimo 8 caracteres, una mayúscula, un número y un carácter especial.
            </span>
          </label>
          <label className="block text-sm font-medium text-slate-700">
            Confirmar nueva contraseña
            <input
              required
              type="password"
              autoComplete="new-password"
              value={passwordConfirm}
              onChange={(event) => setPasswordConfirm(event.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"
            />
          </label>

          {error && (
            <div role="alert" className="rounded-lg border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-700">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full rounded-lg bg-[#1F4E34] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#163c2b] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isSubmitting ? 'Actualizando...' : 'Cambiar contraseña y continuar'}
          </button>
        </form>

        <button
          type="button"
          onClick={handleLogout}
          className="mt-4 w-full text-sm font-medium text-slate-600 hover:text-slate-900"
        >
          Cerrar sesión
        </button>
      </section>
    </main>
  );
}
