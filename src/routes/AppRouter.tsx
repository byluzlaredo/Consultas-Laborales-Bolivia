import { Navigate, Route, Routes, useLocation, Link } from 'react-router-dom';
import { BookOpen, Calculator, FileText, History, MessageCircle, ShieldCheck } from 'lucide-react';
import Navbar from '../components/Navbar';
import NavbarUser from '../components/layout/NavbarUser';
import SidebarAdmin from '../components/layout/SidebarAdmin';
import DocumentUploader from '../components/admin/DocumentUploader';
import AISettingsPage from '../pages/admin/AISettingsPage';
import DashboardPage from '../pages/admin/DashboardPage';
import UsersManagementPage from '../pages/admin/UsersManagementPage';
import NormativaManagementPage from '../pages/admin/NormativaManagementPage';
import NormativaEditPage from '../pages/admin/NormativaEditPage';
import ChatPage from '../pages/user/ChatPage';
import DocumentGeneratorPage from '../pages/user/DocumentGeneratorPage';
import BenefitsCalculatorPage from '../pages/user/BenefitsCalculatorPage';
import HistoryPage from '../pages/user/HistoryPage';
import LoginPage from '../pages/LoginPage';
import { RegisterPage } from '../pages/RegisterPage';
import ResetPasswordPage from '../pages/ResetPasswordPage';
import ForgotPasswordPage from '../pages/ForgotPasswordPage';
import ProfilePage from '../pages/ProfilePage';
import ChangeTemporaryPasswordPage from '../pages/ChangeTemporaryPasswordPage';
import { ProtectedRoute, AdminRoute } from '../components/ProtectedRoute';
import { useAuth } from '../context/AuthContext';

function HomePage(): JSX.Element {
  return (
    <div className="min-h-screen bg-[#F8F9FA]">
      <Navbar />
      <section id="inicio" className="relative scroll-mt-24 overflow-hidden bg-hero">
        <div className="absolute inset-0 bg-[#1F4E34]/45" />
        <div className="relative mx-auto flex max-w-7xl flex-col gap-10 px-4 py-20 sm:px-6 lg:flex-row lg:items-center lg:justify-between lg:px-8">
          <div className="max-w-xl text-white">
            <p className="mb-4 text-sm font-semibold uppercase tracking-[0.3em] text-[#E8D6A0]">Consulta Laboral Bolivia</p>
            <h1 className="text-4xl font-black leading-tight sm:text-5xl">Asesoría laboral confiable y moderna.</h1>
            <p className="mt-5 text-lg text-slate-100/90">
              Soluciones legales, consultas inteligentes, cálculos y soporte especializado para trabajadores y organizaciones.
            </p>
            <div className="mt-8 flex flex-wrap gap-4">
              <a href="/register" className="rounded-xl bg-[#1F4E34] px-6 py-3 text-sm font-semibold text-white transition hover:bg-[#163c2b]">
                Crear cuenta
              </a>
              <a href="/login" className="rounded-xl border border-white/60 bg-white/10 px-6 py-3 text-sm font-semibold text-white transition hover:bg-white/20">
                Iniciar sesión
              </a>
            </div>
          </div>
        </div>
      </section>

      <section id="funcionalidades" className="scroll-mt-24 px-4 py-20 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-7xl">
          <div className="max-w-2xl">
            <p className="text-sm font-semibold uppercase tracking-[0.25em] text-[#C49A45]">Herramientas</p>
            <h2 className="mt-3 text-3xl font-bold text-[#1F4E34]">Funcionalidades para orientarte</h2>
            <p className="mt-3 text-slate-600">Consulta, calcula y prepara documentos laborales desde un mismo lugar.</p>
          </div>
          <div className="mt-9 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {[
              { title: 'Consulta laboral', description: 'Pregunta sobre legislación laboral boliviana y revisa las referencias normativas disponibles.', icon: MessageCircle, href: '/chat' },
              { title: 'Calculadora de beneficios', description: 'Obtén una estimación orientativa de finiquito y beneficios con los datos que ingreses.', icon: Calculator, href: '/calculator' },
              { title: 'Documentos laborales', description: 'Completa modelos de documentos y revisa su contenido antes de exportarlos.', icon: FileText, href: '/documents' },
              { title: 'Historial personal', description: 'Vuelve a consultar tus conversaciones y documentos guardados.', icon: History, href: '/history' },
              { title: 'Referencias legales', description: 'Consulta las normas que el sistema recupera para fundamentar sus respuestas.', icon: BookOpen, href: '/chat' },
              { title: 'Orientación responsable', description: 'Distingue una orientación inicial de una revisión formal de tu caso.', icon: ShieldCheck, href: '#como-funciona' },
            ].map(({ title, description, icon: Icon, href }) => (
              <Link key={title} to={href} className="group rounded-2xl border border-slate-200 bg-white p-6 shadow-sm transition hover:-translate-y-0.5 hover:border-[#1F4E34]/30 hover:shadow-md">
                <Icon className="text-[#1F4E34]" size={24} aria-hidden="true" />
                <h3 className="mt-4 text-lg font-bold text-slate-900">{title}</h3>
                <p className="mt-2 text-sm leading-6 text-slate-600">{description}</p>
                <span className="mt-4 inline-block text-sm font-semibold text-[#1F4E34] group-hover:underline">Conocer más</span>
              </Link>
            ))}
          </div>
        </div>
      </section>

      <section id="como-funciona" className="scroll-mt-24 bg-white px-4 py-20 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-7xl">
          <div className="max-w-2xl">
            <p className="text-sm font-semibold uppercase tracking-[0.25em] text-[#C49A45]">En pocos pasos</p>
            <h2 className="mt-3 text-3xl font-bold text-[#1F4E34]">Cómo funciona</h2>
          </div>
          <ol className="mt-9 grid gap-5 md:grid-cols-3">
            {[
              ['1', 'Elige una herramienta', 'Inicia sesión y abre el chat, la calculadora o el generador de documentos.'],
              ['2', 'Comparte los datos relevantes', 'Incluye fechas, modalidad de contrato y montos cuando sean importantes para tu consulta.'],
              ['3', 'Revisa el resultado y sus límites', 'Comprueba las fuentes y los datos. Para decisiones formales, solicita orientación profesional o institucional.'],
            ].map(([number, title, description]) => (
              <li key={number} className="rounded-2xl bg-[#F8F9FA] p-6">
                <span className="flex h-10 w-10 items-center justify-center rounded-full bg-[#1F4E34] font-bold text-white">{number}</span>
                <h3 className="mt-4 text-lg font-bold text-slate-900">{title}</h3>
                <p className="mt-2 text-sm leading-6 text-slate-600">{description}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section id="faq" className="scroll-mt-24 px-4 py-20 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-4xl">
          <p className="text-sm font-semibold uppercase tracking-[0.25em] text-[#C49A45]">Preguntas frecuentes</p>
          <h2 className="mt-3 text-3xl font-bold text-[#1F4E34]">Lo que conviene saber</h2>
          <div className="mt-8 space-y-3">
            {[
              ['¿El chat reemplaza a un abogado o al Ministerio de Trabajo?', 'No. Ofrece orientación inicial basada en las fuentes disponibles; no sustituye una revisión profesional ni una decisión de la autoridad laboral.'],
              ['¿Los cálculos son definitivos?', 'No. Son estimaciones basadas en los datos ingresados y en las reglas configuradas. Revisa fechas, salarios y conceptos antes de tomar decisiones.'],
              ['¿Qué datos ayudan a obtener una respuesta más útil?', 'Describe qué ocurrió, cuándo, qué modalidad de contrato tienes y qué monto o documento está en discusión. Comparte solo la información necesaria.'],
              ['¿Qué pasa si no aparece una referencia legal?', 'El sistema debe indicarlo y evitar inventar una norma. Puedes reformular la consulta con el tema, la gestión o el tipo de contrato.'],
            ].map(([question, answer]) => (
              <details key={question} className="group rounded-xl border border-slate-200 bg-white p-5">
                <summary className="cursor-pointer font-semibold text-slate-900 marker:text-[#1F4E34]">{question}</summary>
                <p className="mt-3 text-sm leading-6 text-slate-600">{answer}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      <section id="contacto" className="scroll-mt-24 bg-[#1F4E34] px-4 py-16 text-white sm:px-6 lg:px-8">
        <div className="mx-auto flex max-w-7xl flex-col gap-6 md:flex-row md:items-center md:justify-between">
          <div className="max-w-2xl">
            <p className="text-sm font-semibold uppercase tracking-[0.25em] text-[#E8D6A0]">Contacto y orientación</p>
            <h2 className="mt-3 text-3xl font-bold">¿Tienes una consulta laboral?</h2>
            <p className="mt-3 text-sm leading-6 text-white/85">Accede a tu cuenta para consultar en el chat. Si tu situación requiere una decisión oficial o revisar documentos originales, acude al Ministerio de Trabajo o a un profesional de confianza.</p>
          </div>
          <div className="flex shrink-0 flex-wrap gap-3">
            <Link to="/register" className="rounded-xl bg-white px-5 py-3 text-sm font-semibold text-[#1F4E34] transition hover:bg-[#F8F9FA]">Crear cuenta</Link>
            <Link to="/login" className="rounded-xl border border-white/60 px-5 py-3 text-sm font-semibold text-white transition hover:bg-white/10">Iniciar sesión</Link>
          </div>
        </div>
      </section>

      <footer className="bg-[#163c2b] px-4 py-5 text-center text-xs text-white/70 sm:px-6">
        Consulta Laboral Bolivia · Orientación informativa sobre legislación laboral boliviana.
      </footer>
    </div>
  );
}

function AdminPage(): JSX.Element {
  const location = useLocation();
  
  let content;
  if (location.pathname === '/admin/dashboard') {
    content = <DashboardPage />;
  } else if (location.pathname === '/admin/usuarios') {
    content = <UsersManagementPage />;
  } else if (location.pathname === '/admin/normativa') {
    content = <NormativaManagementPage />;
  } else if (location.pathname === '/admin/normativa/nueva') {
    content = <DocumentUploader />;
  } else if (location.pathname === '/admin/normativa/modificar') {
    content = <NormativaEditPage />;
  } else {
    content = <NormativaManagementPage />;
  }

  return (
    <div className="flex min-h-screen flex-col bg-[#F8F9FA] lg:flex-row">
      <SidebarAdmin />
      <main className="min-w-0 flex-1">
        {content}
      </main>
    </div>
  );
}

function AdminSettingsPage(): JSX.Element {
  return <div className="flex min-h-screen flex-col bg-[#F8F9FA] lg:flex-row"><SidebarAdmin /><main className="min-w-0 flex-1"><AISettingsPage /></main></div>;
}

function UserLayout({ children }: { children: JSX.Element }): JSX.Element {
  const location = useLocation();
  const isChatPage = location.pathname === '/chat';
  return (
    <div className={`${isChatPage ? 'flex h-dvh flex-col overflow-hidden' : 'min-h-screen'} bg-[#F8F9FA]`}>
      <NavbarUser />
      {children}
    </div>
  );
}

function ProfileRoute(): JSX.Element {
  const { user } = useAuth();

  if (user?.rol === 'ADMINISTRADOR') {
    return (
      <div className="flex min-h-screen flex-col bg-[#F8F9FA] lg:flex-row">
        <SidebarAdmin />
        <main className="min-w-0 flex-1">
          <ProfilePage />
        </main>
      </div>
    );
  }

  return <UserLayout><ProfilePage /></UserLayout>;
}

export function AppRouter(): JSX.Element {
  return (
    <Routes>
      <Route path="/" element={<HomePage />} />
      <Route path="/login" element={<LoginPage />} />
      <Route path="/register" element={<RegisterPage />} />
      <Route path="/reset-password" element={<ResetPasswordPage />} />
      <Route path="/forgot-password" element={<ForgotPasswordPage />} />
      <Route
        path="/change-password-required"
        element={
          <ProtectedRoute>
            <ChangeTemporaryPasswordPage />
          </ProtectedRoute>
        }
      />

      <Route
        path="/profile"
        element={
          <ProtectedRoute>
            <ProfileRoute />
          </ProtectedRoute>
        }
      />

      <Route
        path="/chat"
        element={
          <ProtectedRoute>
            <UserLayout><ChatPage /></UserLayout>
          </ProtectedRoute>
        }
      />

      <Route 
        path="/documents" 
        element={
          <ProtectedRoute>
            <UserLayout><DocumentGeneratorPage /></UserLayout>
          </ProtectedRoute>
        } 
      />
      
      <Route 
        path="/calculator" 
        element={
          <ProtectedRoute>
            <UserLayout><BenefitsCalculatorPage /></UserLayout>
          </ProtectedRoute>
        } 
      />
      
      <Route 
        path="/history" 
        element={
          <ProtectedRoute>
            <UserLayout><HistoryPage /></UserLayout>
          </ProtectedRoute>
        } 
      />

      <Route
        path="/admin/dashboard"
        element={
          <AdminRoute>
            <AdminPage />
          </AdminRoute>
        }
      />

      <Route
        path="/admin/usuarios"
        element={
          <AdminRoute>
            <AdminPage />
          </AdminRoute>
        }
      />

      <Route
        path="/admin/normativa"
        element={
          <AdminRoute>
            <AdminPage />
          </AdminRoute>
        }
      />

      <Route
        path="/admin/normativa/nueva"
        element={
          <AdminRoute>
            <AdminPage />
          </AdminRoute>
        }
      />

      <Route
        path="/admin/normativa/modificar"
        element={
          <AdminRoute>
            <AdminPage />
          </AdminRoute>
        }
      />

      <Route
        path="/admin/configuracion"
        element={
          <AdminRoute>
            <AdminSettingsPage />
          </AdminRoute>
        }
      />

      <Route
        path="/admin"
        element={<Navigate to="/admin/dashboard" replace />}
      />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
