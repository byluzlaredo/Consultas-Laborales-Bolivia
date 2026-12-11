import { Calculator, FileText, History, LogOut, MessageCircle, User } from 'lucide-react';
import { NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';

export default function NavbarUser(): JSX.Element {
  const { logout } = useAuth();
  const navigate = useNavigate();
  const linkClass = ({ isActive }: { isActive: boolean }): string => `flex min-w-0 items-center justify-center gap-1 rounded-xl px-1 py-2 text-[11px] font-semibold sm:gap-2 sm:px-2 sm:text-xs md:justify-start md:px-3 md:text-sm ${isActive ? 'bg-[#1F4E34] text-white' : 'text-slate-600 hover:bg-[#1F4E34]/10 hover:text-[#1F4E34]'}`;
  return (
    <header className="border-b border-slate-200 bg-white">
      <nav className="mx-auto grid max-w-7xl grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2 px-4 py-2.5 sm:px-6 lg:px-8 md:flex md:flex-wrap md:gap-3">
        <NavLink to="/chat" aria-label="Consulta Laboral Bolivia" className="flex min-w-0 items-center">
          <img src="/Imagenes/LogoSinFondo.png" alt="Consulta Laboral Bolivia" className="h-9 w-auto max-w-[150px] object-contain sm:h-10 sm:max-w-[170px]" />
        </NavLink>
        <div className="flex items-center gap-2">
          <button type="button" onClick={() => { logout(); navigate('/login'); }} className="rounded-xl p-2 text-slate-500 hover:bg-red-50 hover:text-red-700" title="Cerrar sesión" aria-label="Cerrar sesión">
            <LogOut size={17} />
          </button>
        </div>
        <div className="col-span-2 grid grid-cols-5 gap-1 md:col-span-1 md:ml-auto md:flex md:items-center md:gap-2">
          <NavLink to="/chat" aria-label="Chat" className={linkClass}>
            <MessageCircle size={16} className="shrink-0" /><span>Chat</span>
          </NavLink>
          <NavLink to="/documents" aria-label="Documentos" className={linkClass}>
            <FileText size={16} className="shrink-0" /><span className="md:hidden">Docs</span><span className="hidden md:inline">Documentos</span>
          </NavLink>
          <NavLink to="/calculator" aria-label="Cálculos laborales" className={linkClass}>
            <Calculator size={16} className="shrink-0" /><span className="md:hidden">Cálc.</span><span className="hidden md:inline">Cálculos laborales</span>
          </NavLink>
          <NavLink to="/history" aria-label="Historial" className={linkClass}>
            <History size={16} className="shrink-0" /><span className="md:hidden">Hist.</span><span className="hidden md:inline">Historial</span>
          </NavLink>
          <NavLink to="/profile" aria-label="Mi perfil" title="Editar perfil y cambiar contraseña" className={linkClass}>
            <User size={16} className="shrink-0" /><span>Perfil</span>
          </NavLink>
        </div>
      </nav>
    </header>
  );
}
