import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import type { ReactNode } from 'react';

interface ProtectedRouteProps {
  children: ReactNode;
}

/**
 * Componente que protege rutas que requieren autenticación
 * Si el usuario no está autenticado, redirige a /login
 */
export function ProtectedRoute({ children }: ProtectedRouteProps) {
  const { isAuthenticated, isLoading, user } = useAuth();
  const location = useLocation();

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="text-center">
          <div className="animate-spin inline-block w-8 h-8 border-4 border-gray-200 border-t-blue-600 rounded-full"></div>
          <p className="mt-4 text-gray-600">Cargando...</p>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  if (user?.debe_cambiar_password && location.pathname !== '/change-password-required') {
    return <Navigate to="/change-password-required" replace />;
  }

  if (!user?.debe_cambiar_password && location.pathname === '/change-password-required') {
    return <Navigate to={user?.rol === 'ADMINISTRADOR' ? '/admin/normativa' : '/chat'} replace />;
  }

  return <>{children}</>;
}

/**
 * Componente que protege rutas solo para administradores
 * Si el usuario no es admin, redirige a /chat o /login
 */
export function AdminRoute({ children }: ProtectedRouteProps) {
  const { isAuthenticated, user, isLoading } = useAuth();

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="text-center">
          <div className="animate-spin inline-block w-8 h-8 border-4 border-gray-200 border-t-blue-600 rounded-full"></div>
          <p className="mt-4 text-gray-600">Cargando...</p>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  if (user?.debe_cambiar_password) {
    return <Navigate to="/change-password-required" replace />;
  }

  if (user?.rol !== 'ADMINISTRADOR') {
    return (
      <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/45 px-4" role="alertdialog" aria-modal="true" aria-labelledby="access-denied-title">
        <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-2xl">
          <h1 id="access-denied-title" className="text-2xl font-bold text-[#8B0000]">Acceso denegado</h1>
          <p className="mt-3 text-sm text-slate-600">No tienes permiso para abrir esta sección con el perfil seleccionado.</p>
          <div className="mt-5 flex flex-col-reverse gap-3 sm:flex-row sm:justify-center">
            <button type="button" onClick={() => window.history.back()} className="rounded-xl border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-700">
              Permanecer aquí
            </button>
            <a href="/chat" className="rounded-xl bg-[#1F4E34] px-4 py-2.5 text-sm font-semibold text-white">
              Ir al chat
            </a>
          </div>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}
