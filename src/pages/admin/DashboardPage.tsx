import { useEffect, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Clock3,
  FileText,
  LoaderCircle,
  RefreshCw,
  ShieldCheck,
  UserRound,
  Users,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';

interface DashboardStats {
  totalUsuarios: number;
  administradores: number;
  usuariosGenerales: number;
  usuariosActivos: number;
  usuariosInactivos: number;
  administradoresActivos: number;
  administradoresInactivos: number;
  usuariosGeneralesActivos: number;
  usuariosGeneralesInactivos: number;
  totalNormativas: number;
  activas: number;
  inactivas: number;
  derogadas: number;
  modificadas: number;
  procesadas: number;
  pendienteProcesamiento: number;
  procesando: number;
  conError: number;
}

interface DailyActivity {
  fecha: string;
  consultas: number;
  usuariosUltimoAcceso: number;
  documentosCargados: number;
}

interface DashboardData {
  stats: DashboardStats;
  activity: DailyActivity[];
}

interface ApiResult<T> {
  success?: boolean;
  message?: string;
  data?: T;
}

const emptyStats: DashboardStats = {
  totalUsuarios: 0,
  administradores: 0,
  usuariosGenerales: 0,
  usuariosActivos: 0,
  usuariosInactivos: 0,
  administradoresActivos: 0,
  administradoresInactivos: 0,
  usuariosGeneralesActivos: 0,
  usuariosGeneralesInactivos: 0,
  totalNormativas: 0,
  activas: 0,
  inactivas: 0,
  derogadas: 0,
  modificadas: 0,
  procesadas: 0,
  pendienteProcesamiento: 0,
  procesando: 0,
  conError: 0,
};

const readResponse = async <T,>(response: Response, fallbackMessage: string): Promise<T> => {
  const result = await response.json() as ApiResult<T>;
  if (!response.ok) throw new Error(result.message || fallbackMessage);
  if (result.data === undefined) {
    if (result.success === undefined) return result as T;
    throw new Error(result.message || fallbackMessage);
  }
  return result.data;
};

const DonutChart = ({
  title,
  values,
}: {
  title: string;
  values: Array<{ label: string; value: number; color: string }>;
}): JSX.Element => {
  const total = values.reduce((sum, item) => sum + item.value, 0);
  const circumference = 2 * Math.PI * 40;
  let offset = 0;

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
      <h3 className="text-sm font-bold text-slate-800">{title}</h3>
      <div className="mt-3 flex flex-wrap items-center gap-4">
        <div className="relative h-28 w-28 shrink-0" role="img" aria-label={`${title}: ${total} registros`}>
          <svg viewBox="0 0 100 100" className="h-full w-full -rotate-90">
            <circle cx="50" cy="50" r="40" fill="none" stroke="#E2E8F0" strokeWidth="12" />
            {total > 0 && values.map((item) => {
              const length = (item.value / total) * circumference;
              const circle = (
                <circle
                  key={item.label}
                  cx="50"
                  cy="50"
                  r="40"
                  fill="none"
                  stroke={item.color}
                  strokeWidth="12"
                  strokeDasharray={`${length} ${circumference - length}`}
                  strokeDashoffset={-offset}
                />
              );
              offset += length;
              return circle;
            })}
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <span className="text-xl font-bold text-slate-900">{total}</span>
            <span className="text-[10px] text-slate-500">total</span>
          </div>
        </div>
        <ul className="min-w-[135px] flex-1 space-y-1.5">
          {values.map((item) => (
            <li key={item.label} className="flex items-center justify-between gap-2 text-xs">
              <span className="flex min-w-0 items-center gap-1.5 text-slate-600">
                <span className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: item.color }} />
                <span className="truncate">{item.label}</span>
              </span>
              <span className="font-semibold tabular-nums text-slate-800">{item.value}</span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
};

const UserRoleChart = ({ stats }: { stats: DashboardStats }): JSX.Element => {
  const groups = [
    { label: 'Administradores', active: stats.administradoresActivos, inactive: stats.administradoresInactivos },
    { label: 'Usuarios generales', active: stats.usuariosGeneralesActivos, inactive: stats.usuariosGeneralesInactivos },
  ];
  return (
    <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
      <h3 className="text-sm font-bold text-slate-800">Usuarios por rol y actividad</h3>
      <div className="mt-3 flex flex-wrap gap-4 text-[11px] text-slate-600">
        <span className="inline-flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-full bg-[#1F4E34]" />Activos</span>
        <span className="inline-flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-full bg-slate-300" />Inactivos</span>
      </div>
      <div className="mt-4 space-y-3">
        {groups.map((group) => {
          const total = group.active + group.inactive;
          const activePercent = total ? (group.active / total) * 100 : 0;
          return (
            <div key={group.label}>
              <div className="mb-1.5 flex items-center justify-between gap-3 text-xs">
                <span className="font-medium text-slate-700">{group.label}</span>
                <span className="text-slate-500">{total} cuentas</span>
              </div>
              <div className="flex h-3 overflow-hidden rounded-full bg-slate-100" role="img" aria-label={`${group.label}: ${group.active} activos y ${group.inactive} inactivos`}>
                <span className="bg-[#1F4E34] transition-all" style={{ width: `${activePercent}%` }} />
                <span className="bg-slate-300" style={{ width: `${total ? 100 - activePercent : 0}%` }} />
              </div>
              <p className="mt-1 text-[11px] text-slate-500">{group.active} activos · {group.inactive} inactivos</p>
            </div>
          );
        })}
      </div>
      <div className="mt-3 grid grid-cols-2 gap-3 border-t border-slate-100 pt-3 text-xs">
        <p className="text-slate-600">Cuentas activas <strong className="float-right text-slate-900">{stats.usuariosActivos}</strong></p>
        <p className="text-slate-600">Cuentas inactivas <strong className="float-right text-slate-900">{stats.usuariosInactivos}</strong></p>
      </div>
    </section>
  );
};

const ActivityChart = ({ activity }: { activity: DailyActivity[] }): JSX.Element => {
  const width = 720;
  const height = 180;
  const left = 38;
  const right = 12;
  const top = 14;
  const bottom = 35;
  const chartWidth = width - left - right;
  const chartHeight = height - top - bottom;
  const maxValue = Math.max(1, ...activity.flatMap((day) => [day.consultas, day.documentosCargados, day.usuariosUltimoAcceso]));
  const x = (index: number): number => left + (activity.length > 1 ? (index / (activity.length - 1)) * chartWidth : chartWidth / 2);
  const y = (value: number): number => top + chartHeight - (value / maxValue) * chartHeight;
  const linePoints = (key: 'consultas' | 'documentosCargados' | 'usuariosUltimoAcceso'): string =>
    activity.map((day, index) => `${x(index)},${y(day[key])}`).join(' ');
  const formatDay = (date: string): string => new Date(`${date}T00:00:00`).toLocaleDateString('es-BO', { day: '2-digit', month: '2-digit' });

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 className="font-bold text-slate-800">Actividad de los últimos 14 días</h3>
          <p className="mt-0.5 text-xs text-slate-500">Consultas, cargas de documentos y último acceso registrado.</p>
        </div>
        <div className="flex flex-wrap gap-3 text-[11px] text-slate-600">
          <span className="inline-flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-full bg-[#1F4E34]" />Consultas</span>
          <span className="inline-flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-full bg-[#C49A45]" />Documentos</span>
          <span className="inline-flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-full bg-violet-600" />Último acceso</span>
        </div>
      </div>
      <div className="mt-2 overflow-hidden">
        <svg viewBox={`0 0 ${width} ${height}`} className="h-auto w-full" role="img" aria-label="Gráfico de actividad diaria de consultas y documentos cargados">
          {[0, 0.5, 1].map((fraction) => {
            const gridY = top + chartHeight * fraction;
            return <line key={fraction} x1={left} x2={width - right} y1={gridY} y2={gridY} stroke="#E2E8F0" strokeDasharray="4 4" />;
          })}
          <polyline points={linePoints('consultas')} fill="none" stroke="#1F4E34" strokeWidth="3" strokeLinejoin="round" strokeLinecap="round" />
          <polyline points={linePoints('documentosCargados')} fill="none" stroke="#C49A45" strokeWidth="3" strokeLinejoin="round" strokeLinecap="round" />
          <polyline points={linePoints('usuariosUltimoAcceso')} fill="none" stroke="#7C3AED" strokeWidth="3" strokeLinejoin="round" strokeLinecap="round" />
          {activity.map((day, index) => (
            <g key={day.fecha}>
              <circle cx={x(index)} cy={y(day.consultas)} r="3" fill="#1F4E34" />
              <circle cx={x(index)} cy={y(day.documentosCargados)} r="3" fill="#C49A45" />
              <circle cx={x(index)} cy={y(day.usuariosUltimoAcceso)} r="3" fill="#7C3AED" />
              {index % 2 === 0 && <text x={x(index)} y={height - 10} textAnchor="middle" className="fill-slate-500 text-[10px]">{formatDay(day.fecha)}</text>}
            </g>
          ))}
        </svg>
      </div>
      <div className="mt-2 grid gap-2 sm:grid-cols-3">
        <p className="rounded-lg bg-slate-50 px-3 py-1.5 text-xs text-slate-600">Consultas <strong className="float-right text-slate-900">{activity.reduce((sum, day) => sum + day.consultas, 0)}</strong></p>
        <p className="rounded-lg bg-slate-50 px-3 py-1.5 text-xs text-slate-600">Documentos cargados <strong className="float-right text-slate-900">{activity.reduce((sum, day) => sum + day.documentosCargados, 0)}</strong></p>
        <p className="rounded-lg bg-slate-50 px-3 py-1.5 text-xs text-slate-600">Últimos accesos <strong className="float-right text-slate-900">{activity.reduce((sum, day) => sum + day.usuariosUltimoAcceso, 0)}</strong></p>
      </div>
      <p className="mt-2 text-[10px] leading-4 text-slate-500">Se registra el último acceso por cuenta, no el historial de todas sus sesiones.</p>
    </section>
  );
};

export default function DashboardPage(): JSX.Element {
  const { user } = useAuth();
  const [data, setData] = useState<DashboardData | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    let active = true;
    const fetchDashboard = async (): Promise<void> => {
      setIsLoading(true);
      setError('');
      const token = localStorage.getItem('clb_token');
      const headers: Record<string, string> = token ? { Authorization: `Bearer ${token}` } : {};
      try {
        const [usersResponse, normsResponse, activityResponse] = await Promise.all([
          fetch('/api/admin/users/estadisticas', { headers }),
          fetch('/api/admin/normativa/estadisticas', { headers }),
          fetch('/api/admin/dashboard/actividad', { headers }),
        ]);
        const [usersStats, normsStats, activity] = await Promise.all([
          readResponse<Omit<DashboardStats, keyof Pick<DashboardStats, 'totalNormativas' | 'activas' | 'inactivas' | 'derogadas' | 'modificadas' | 'procesadas' | 'pendienteProcesamiento' | 'procesando' | 'conError'>>>(usersResponse, 'No se pudieron cargar las estadísticas de usuarios.'),
          readResponse<Pick<DashboardStats, 'totalNormativas' | 'activas' | 'inactivas' | 'derogadas' | 'modificadas' | 'procesadas' | 'pendienteProcesamiento' | 'procesando' | 'conError'>>(normsResponse, 'No se pudieron cargar las estadísticas de normativa.'),
          readResponse<DailyActivity[]>(activityResponse, 'No se pudo cargar la actividad del sistema.'),
        ]);
        if (active) setData({ stats: { ...emptyStats, ...usersStats, ...normsStats }, activity });
      } catch (requestError) {
        if (active) setError(requestError instanceof Error ? requestError.message : 'No se pudieron cargar las métricas.');
      } finally {
        if (active) setIsLoading(false);
      }
    };
    void fetchDashboard();
    return () => { active = false; };
  }, [refreshKey]);

  const stats = data?.stats ?? emptyStats;
  const metricCards = [
    { label: 'Usuarios registrados', value: stats.totalUsuarios, detail: `${stats.usuariosActivos} cuentas activas`, icon: Users, tone: 'blue' },
    { label: 'Administradores', value: stats.administradores, detail: `${stats.usuariosGenerales} usuarios generales`, icon: ShieldCheck, tone: 'violet' },
    { label: 'Normativas registradas', value: stats.totalNormativas, detail: `${stats.procesadas} procesadas para RAG`, icon: FileText, tone: 'gold' },
    { label: 'Normativas activas', value: stats.activas, detail: `${stats.inactivas} inactivas`, icon: CheckCircle2, tone: 'green' },
    { label: 'Pendientes / procesando', value: stats.pendienteProcesamiento + stats.procesando, detail: `${stats.pendienteProcesamiento} pendientes · ${stats.procesando} en curso`, icon: Clock3, tone: 'cyan' },
    { label: 'Con errores', value: stats.conError, detail: stats.conError ? 'Requieren revisión' : 'Sin incidencias', icon: AlertTriangle, tone: 'red' },
  ];
  const toneClasses: Record<string, string> = {
    blue: 'bg-blue-50 text-blue-700',
    violet: 'bg-violet-50 text-violet-700',
    gold: 'bg-amber-50 text-amber-800',
    green: 'bg-emerald-50 text-emerald-700',
    cyan: 'bg-cyan-50 text-cyan-700',
    red: 'bg-red-50 text-red-700',
  };

  return (
    <main className="min-h-screen min-w-0 bg-[#F8F9FA] px-3 py-4 sm:px-5 lg:px-6">
      <div className="mx-auto max-w-7xl">
        <header className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-sm font-semibold uppercase tracking-[0.2em] text-[#C49A45]">Centro de control</p>
            <h1 className="mt-1 text-2xl font-bold text-[#1F4E34]">Dashboard</h1>
            <p className="mt-1 text-sm text-slate-600">Hola, {user?.nombre}. Resumen operativo de la plataforma.</p>
          </div>
          <button type="button" onClick={() => setRefreshKey((key) => key + 1)} disabled={isLoading} className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50">
            <RefreshCw size={16} className={isLoading ? 'animate-spin' : ''} />Actualizar
          </button>
        </header>

        {error && <div role="alert" className="mb-6 rounded-xl border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>}
        {isLoading && !data ? (
          <div role="status" className="flex items-center justify-center gap-3 rounded-2xl border border-slate-200 bg-white py-16 text-slate-600">
            <LoaderCircle className="animate-spin" size={20} />Cargando métricas...
          </div>
        ) : data ? (
          <>
            <section aria-labelledby="kpi-heading">
              <div className="mb-2 flex items-center gap-2">
                <Activity size={16} className="text-[#1F4E34]" />
                <h2 id="kpi-heading" className="text-sm font-bold text-slate-800">Resumen del sistema</h2>
              </div>
              <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-6">
                {metricCards.map((card) => {
                  const Icon = card.icon;
                  return (
                    <article key={card.label} className="rounded-xl border border-slate-200 bg-white p-3 shadow-sm">
                      <div className="flex items-center justify-between gap-2">
                        <div>
                          <p className="text-xs font-medium leading-4 text-slate-500">{card.label}</p>
                          <p className="mt-1 text-2xl font-bold tabular-nums text-slate-900">{card.value}</p>
                        </div>
                        <span className={`rounded-lg p-2 ${toneClasses[card.tone]}`}><Icon size={17} /></span>
                      </div>
                      <p className="mt-1 truncate text-[10px] text-slate-500">{card.detail}</p>
                    </article>
                  );
                })}
              </div>
            </section>

            <section className="mt-4 grid gap-3 md:grid-cols-2 2xl:grid-cols-4" aria-label="Distribución de estados y usuarios">
              <DonutChart title="Estado de procesamiento para RAG" values={[
                { label: 'Procesadas', value: stats.procesadas, color: '#1F4E34' },
                { label: 'Pendientes', value: stats.pendienteProcesamiento, color: '#D99A22' },
                { label: 'Procesando', value: stats.procesando, color: '#2196A6' },
                { label: 'Con error', value: stats.conError, color: '#C2413B' },
              ]} />
              <DonutChart title="Vigencia legal" values={[
                { label: 'Activas', value: stats.activas, color: '#1F4E34' },
                { label: 'Inactivas', value: stats.inactivas, color: '#94A3B8' },
                { label: 'Derogadas', value: stats.derogadas, color: '#C2413B' },
                { label: 'Modificadas', value: stats.modificadas, color: '#C49A45' },
              ]} />
              <UserRoleChart stats={stats} />
              <div className="flex flex-col justify-center rounded-xl border border-[#1F4E34]/15 bg-[#1F4E34]/5 p-4">
                <h3 className="text-sm font-bold text-[#1F4E34]">Cómo leer los estados</h3>
                <p className="mt-1.5 text-xs leading-5 text-slate-600"><strong>Procesamiento:</strong> indica si el PDF se indexó para el asistente. <strong>Vigencia:</strong> estado legal de la norma; no cambia cuál versión usa RAG.</p>
                <Link to="/admin/normativa" className="mt-2 inline-flex w-fit items-center gap-1.5 text-xs font-semibold text-[#1F4E34] hover:underline">
                  <FileText size={14} />Revisar documentos →
                </Link>
              </div>
            </section>

            {data.activity.length > 0 && <div className="mt-4"><ActivityChart activity={data.activity} /></div>}

            <section className="mt-3 grid gap-2 sm:grid-cols-2">
              <Link to="/admin/usuarios" className="group flex items-center gap-3 rounded-xl border border-slate-200 bg-white p-3 shadow-sm transition hover:border-[#1F4E34]/30 hover:shadow-md">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-blue-700"><UserRound size={17} /></span>
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-bold text-[#1F4E34]">Gestión de usuarios</span>
                  <span className="block truncate text-xs text-slate-600">Roles y cuentas del sistema</span>
                </span>
                <span className="text-xs font-semibold text-[#1F4E34] group-hover:underline">Abrir →</span>
              </Link>
              <Link to="/admin/normativa" className="group flex items-center gap-3 rounded-xl border border-slate-200 bg-white p-3 shadow-sm transition hover:border-[#1F4E34]/30 hover:shadow-md">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-[#1F4E34]"><FileText size={17} /></span>
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-bold text-[#1F4E34]">Gestión de normativa</span>
                  <span className="block truncate text-xs text-slate-600">PDFs, versiones y procesamiento RAG</span>
                </span>
                <span className="text-xs font-semibold text-[#1F4E34] group-hover:underline">Abrir →</span>
              </Link>
            </section>
          </>
        ) : (
          <div role="status" className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-slate-600">
            No hay métricas disponibles.
          </div>
        )}
      </div>
    </main>
  );
}
