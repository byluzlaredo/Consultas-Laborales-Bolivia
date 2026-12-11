import { useState } from 'react';
import { BarChart3, FilePlus2, FileText, LogOut, Menu, Pencil, Settings, User, Users, X } from 'lucide-react';
import { NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';

export default function SidebarAdmin(): JSX.Element {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [isMenuOpen, setIsMenuOpen] = useState(true);
  const signOut = (): void => { logout(); navigate('/login'); };
  const linkClass = ({ isActive }: { isActive: boolean }): string => `flex min-w-0 items-center gap-3 break-words rounded-xl px-3 py-3 text-sm font-semibold leading-tight transition sm:px-4 ${isActive ? 'bg-[#1F4E34] text-white' : 'text-slate-600 hover:bg-[#1F4E34]/10 hover:text-[#1F4E34]'}`;
  const closeMenu = (): void => {
    if (!window.matchMedia('(min-width: 1024px)').matches) {
      setIsMenuOpen(false);
    }
  };
  return (
    <aside className={`flex w-full shrink-0 flex-col border-b border-slate-200 bg-white p-3 transition-[width,padding] sm:p-4 lg:min-h-screen lg:border-b-0 lg:border-r ${
      isMenuOpen ? 'lg:w-72' : 'lg:w-16 lg:p-2'
    }`}>
      <div className={`flex min-w-0 items-center gap-3 px-2 py-2 sm:px-3 sm:py-3 ${
        isMenuOpen ? 'justify-between' : 'justify-between lg:flex-col lg:px-0'
      }`}>
        <div className={`flex min-w-0 items-center gap-3 ${isMenuOpen ? 'flex-1' : 'lg:justify-center'}`}>
          <img
            src="/Imagenes/LogoSinFondo.png"
            alt="Consulta Laboral Bolivia"
            className={`shrink-0 object-contain ${isMenuOpen ? 'h-12 w-12' : 'h-9 w-9'}`}
          />
          {isMenuOpen && (
            <div className="min-w-0 flex-1">
              <p className="font-bold text-[#1F4E34]">Panel Admin</p>
              <p className="truncate text-xs text-slate-500">{user?.correo}</p>
            </div>
          )}
        </div>
        <button
          type="button"
          onClick={() => setIsMenuOpen((open) => !open)}
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-slate-600 transition hover:bg-[#1F4E34]/10 hover:text-[#1F4E34] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1F4E34]"
          aria-label={isMenuOpen ? 'Cerrar menú de administración' : 'Abrir menú de administración'}
          aria-expanded={isMenuOpen}
          aria-controls="admin-navigation"
        >
          {isMenuOpen ? <X size={21} /> : <Menu size={21} />}
        </button>
      </div>
      {isMenuOpen && (
        <button
          type="button"
          onClick={signOut}
          className="mt-2 flex w-full items-center justify-center gap-2 rounded-xl border border-slate-200 px-3 py-2.5 text-sm font-semibold text-slate-600 transition hover:border-red-200 hover:bg-red-50 hover:text-red-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-300 lg:mt-1"
          aria-label="Cerrar sesión"
        >
          <LogOut size={18} />
          Cerrar sesión
        </button>
      )}
      <nav
        id="admin-navigation"
        aria-label="Menú de administración"
        className={`${isMenuOpen ? 'grid' : 'hidden'} mt-2 grid-cols-2 gap-2 sm:grid-cols-3 lg:mt-8 lg:grid-cols-1`}
      >
        <NavLink to="/admin/dashboard" onClick={closeMenu} className={linkClass}>
          <BarChart3 size={18} />
          Dashboard
        </NavLink>
        <NavLink to="/admin/usuarios" onClick={closeMenu} className={linkClass}>
          <Users size={18} />
          Usuarios
        </NavLink>
        <NavLink to="/admin/normativa" end onClick={closeMenu} className={linkClass}>
          <FileText size={18} />
          Tabla de normas
        </NavLink>
        <NavLink to="/admin/normativa/nueva" onClick={closeMenu} className={linkClass}>
          <FilePlus2 size={18} />
          Crear normativa
        </NavLink>
        <NavLink to="/admin/normativa/modificar" onClick={closeMenu} className={linkClass}>
          <Pencil size={18} />
          Modificar normativa
        </NavLink>
        <NavLink to="/admin/configuracion" onClick={closeMenu} className={linkClass}>
          <Settings size={18} />
          Configuración IA
        </NavLink>
        <NavLink to="/profile" onClick={closeMenu} className={linkClass}>
          <User size={18} />
          Mi perfil
        </NavLink>
      </nav>
    </aside>
  );
}
